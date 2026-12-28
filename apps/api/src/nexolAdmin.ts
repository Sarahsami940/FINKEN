/**
 * Read-only endpoints for Nexol's central admin panel (admin.nexol.systems).
 *
 * Nexol staff are not Finken users, so these routes sit outside /v1 and have their own
 * sign-in: the admin's access token, signed by Nexol's API (RS256) and checked here against
 * Nexol's PUBLIC key. Finken never holds anything that can sign one.
 *
 * What staff can see is account facts and counts: who has an account, which plan, when they
 * were last seen, how the product is used. Never records, amounts, names of accounts or
 * anything a person typed into their money, except feedback they sent to us on purpose.
 *
 * Off unless NEXOL_ADMIN_PUBLIC_KEY_BASE64 is set. The browser may call it only from the
 * origins in NEXOL_ADMIN_ORIGINS.
 */
import { importSPKI, jwtVerify } from 'jose';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { PLAN_INFO, PLANS } from '@finken/domain/plans';
import { z } from 'zod';
import type { Db } from './db';

export interface NexolAdminOptions {
  db: Db;
  /** Nexol's access-token public key: a PEM, base64-encoded (the same value as Nexol's JWT_PUBLIC_KEY_BASE64). */
  publicKeyBase64: string;
  /** Exact origins allowed to call from a browser, such as https://admin.nexol.systems. */
  origins: string[];
  plansOn: boolean;
}

const ISSUER = 'nexol-api';
const AUDIENCE = 'nexol-admin';

const Paging = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});
const UsersQuery = Paging.extend({
  search: z.string().trim().max(100).optional(),
  plan: z.enum(PLANS as [string, ...string[]]).optional(),
});
const FeedbackQuery = Paging.extend({ status: z.enum(['new', 'seen', 'done']).optional() });
const UsageQuery = z.object({ days: z.coerce.number().int().min(1).max(365).default(30) });
const UserParams = z.object({ id: z.string().min(1).max(100) });

/** `%` and `_` typed into a search box mean themselves. */
const likeOf = (s: string) => `%${s.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
const TODAY = `(now() at time zone 'utc')::date`;

export function registerNexolAdmin(app: FastifyInstance, { db, publicKeyBase64, origins, plansOn }: NexolAdminOptions) {
  let key: Promise<Awaited<ReturnType<typeof importSPKI>>> | null = null;
  const publicKey = () => (key ??= importSPKI(Buffer.from(publicKeyBase64, 'base64').toString('utf8'), 'RS256'));

  app.register(async (admin) => {
    admin.addHook('onRequest', async (req: FastifyRequest, reply: FastifyReply) => {
      // CORS first, so even a refusal can be read by the admin page.
      const origin = req.headers.origin;
      if (origin && origins.includes(origin)) {
        reply.header('access-control-allow-origin', origin);
        reply.header('vary', 'Origin');
        reply.header('access-control-allow-headers', 'authorization, content-type');
        reply.header('access-control-allow-methods', 'GET, OPTIONS');
        reply.header('access-control-max-age', '600');
        // Allowed to be read by that origin (the global default is same-origin).
        reply.header('cross-origin-resource-policy', 'cross-origin');
      }
      if (req.method === 'OPTIONS') return reply.code(204).send();

      const header = req.headers.authorization ?? '';
      const token = header.startsWith('Bearer ') ? header.slice(7) : '';
      try {
        if (!token) throw new Error('missing');
        const { payload } = await jwtVerify(token, await publicKey(), { issuer: ISSUER, audience: AUDIENCE, algorithms: ['RS256'] });
        // A token that may only change a password is not a working session.
        if (payload.scope !== 'full') throw new Error('scope');
        (req as FastifyRequest & { nexolAdmin?: string }).nexolAdmin = typeof payload.email === 'string' ? payload.email : String(payload.sub);
      } catch {
        return reply.code(401).send({ error: 'Sign in to the Nexol admin again.' });
      }
    });
    // The global hook stamps same-origin on every response; allowed origins were set above, so undo it only for them.
    admin.addHook('onSend', async (req, reply) => {
      const origin = req.headers.origin;
      if (origin && origins.includes(origin)) reply.header('cross-origin-resource-policy', 'cross-origin');
    });

    /** Browser preflight: the hook above has already added the CORS headers and answered. */
    admin.options('/admin/v1/*', async (_req, reply) => reply.code(204).send());

    /** Is the link working, and who does Finken think is calling. */
    admin.get('/admin/v1/ping', async (req) => ({ ok: true, admin: (req as FastifyRequest & { nexolAdmin?: string }).nexolAdmin ?? null }));

    admin.get('/admin/v1/summary', async () => {
      const [u] = await db.query<Record<string, number>>(
        `select count(*)::int as total,
           count(*) filter (where password_hash is not null)::int as with_password,
           count(*) filter (where email_verified_at is not null)::int as verified,
           count(*) filter (where beta_joined_at is not null)::int as joined_beta,
           count(*) filter (where created_at > now() - interval '7 days')::int as new_7d,
           count(*) filter (where created_at > now() - interval '30 days')::int as new_30d,
           count(*) filter (where last_seen_on = ${TODAY})::int as active_today,
           count(*) filter (where last_seen_on > ${TODAY} - 7)::int as active_7d,
           count(*) filter (where last_seen_on > ${TODAY} - 30)::int as active_30d
         from users`,
      );
      const byPlan = await db.query<{ plan: string; n: number }>('select plan, count(*)::int as n from users group by plan');
      const [del] = await db.query<{ n: number }>('select count(*)::int as n from account_deletions');
      const [fb] = await db.query<{ n: number }>("select count(*)::int as n from feedback where status = 'new'");
      return {
        users: u,
        plans: Object.fromEntries(PLANS.map((p) => [p, byPlan.find((r) => r.plan === p)?.n ?? 0])),
        deletedAccounts: del?.n ?? 0,
        newFeedback: fb?.n ?? 0,
      };
    });

    admin.get('/admin/v1/plans', async () => {
      const byPlan = await db.query<{ plan: string; n: number }>('select plan, count(*)::int as n from users group by plan');
      return {
        // With plans off (the beta), everyone gets everything whatever their plan says.
        enforced: plansOn,
        plans: PLANS.map((p) => ({ key: p, name: PLAN_INFO[p].name, purpose: PLAN_INFO[p].purpose, accounts: byPlan.find((r) => r.plan === p)?.n ?? 0 })),
      };
    });

    admin.get('/admin/v1/users', async (req) => {
      const { page, limit, search, plan } = UsersQuery.parse(req.query);
      const where: string[] = [];
      const params: unknown[] = [];
      if (search) {
        params.push(likeOf(search));
        where.push(`(email ilike $${params.length} or name ilike $${params.length} or id ilike $${params.length})`);
      }
      if (plan) {
        params.push(plan);
        where.push(`plan = $${params.length}`);
      }
      const clause = where.length ? `where ${where.join(' and ')}` : '';
      const [count] = await db.query<{ n: number }>(`select count(*)::int as n from users ${clause}`, params);
      const rows = await db.query<Record<string, unknown>>(
        `select id, email, name, plan, created_at, last_seen_on, beta_joined_at is not null as joined_beta,
           email_verified_at is not null as email_verified, password_hash is not null as has_password
         from users ${clause} order by created_at desc, id limit ${limit} offset ${(page - 1) * limit}`,
        params,
      );
      return { users: rows.map(userRow), meta: { page, limit, total: count?.n ?? 0 } };
    });

    admin.get('/admin/v1/users/:id', async (req, reply) => {
      const { id } = UserParams.parse(req.params);
      const [u] = await db.query<Record<string, unknown>>(
        `select id, email, name, plan, plan_changed_at, time_zone, created_at, last_seen_on, beta_joined_at, beta_wave,
           usage_consent, email_verified_at, password_hash is not null as has_password, locked_until, invite_emailed_at
         from users where id = $1`,
        [id],
      );
      if (!u) return reply.code(404).send({ error: 'No such Finken account.' });
      const [c] = await db.query<Record<string, number>>(
        `select
           (select count(*) from spaces where owner_id = $1)::int as spaces_owned,
           (select count(*) from space_members where user_id = $1)::int as spaces_in,
           (select count(*) from sessions where user_id = $1 and revoked_at is null and expires_at > now())::int as open_sessions,
           (select count(*) from feedback where user_id = $1)::int as feedback,
           (select count(*) from push_subscriptions where user_id = $1)::int as devices_with_reminders`,
        [id],
      );
      return {
        user: {
          ...userRow({ ...u, joined_beta: u.beta_joined_at != null, email_verified: u.email_verified_at != null }),
          timeZone: u.time_zone,
          planChangedAt: u.plan_changed_at,
          betaWave: u.beta_wave,
          usageConsent: u.usage_consent,
          lockedUntil: u.locked_until,
          inviteEmailedAt: u.invite_emailed_at,
        },
        counts: { spacesOwned: c.spaces_owned, spacesIn: c.spaces_in, openSessions: c.open_sessions, feedback: c.feedback, devicesWithReminders: c.devices_with_reminders },
      };
    });

    admin.get('/admin/v1/usage', async (req) => {
      const { days } = UsageQuery.parse(req.query);
      const health = await db.query<Record<string, unknown>>(
        `select day, people, client_errors, server_errors from daily_health where day > ${TODAY} - $1::int order by day`,
        [days],
      );
      const signups = await db.query<{ day: string; n: number }>(
        `select (created_at at time zone 'utc')::date as day, count(*)::int as n from users
         where created_at > now() - make_interval(days => $1::int) group by 1 order by 1`,
        [days],
      );
      // Only people who said yes to counting appear here, and only as counts per feature.
      const features = await db.query<{ event: string; n: number; people: number }>(
        `select event, sum(n)::int as n, count(distinct user_id)::int as people from usage_events
         where day > ${TODAY} - $1::int group by event order by n desc limit 60`,
        [days],
      );
      return {
        days,
        daily: health.map((h) => ({ day: h.day, people: h.people, clientErrors: h.client_errors, serverErrors: h.server_errors })),
        signups,
        features,
      };
    });

    admin.get('/admin/v1/feedback', async (req) => {
      const { page, limit, status } = FeedbackQuery.parse(req.query);
      const params: unknown[] = [];
      let clause = '';
      if (status) {
        params.push(status);
        clause = 'where f.status = $1';
      }
      const [count] = await db.query<{ n: number }>(`select count(*)::int as n from feedback f ${clause}`, params);
      const rows = await db.query<Record<string, unknown>>(
        `select f.id::text as id, f.kind, f.message, f.screen, f.release, f.status, f.created_at, u.id as user_id, u.email
         from feedback f join users u on u.id = f.user_id ${clause}
         order by f.created_at desc limit ${limit} offset ${(page - 1) * limit}`,
        params,
      );
      return {
        feedback: rows.map((r) => ({
          id: r.id,
          kind: r.kind,
          message: r.message,
          screen: r.screen,
          release: r.release,
          status: r.status,
          createdAt: r.created_at,
          userId: r.user_id,
          email: r.email,
        })),
        meta: { page, limit, total: count?.n ?? 0 },
      };
    });
  });
}

function userRow(r: Record<string, unknown>) {
  return {
    id: r.id,
    email: r.email,
    name: r.name,
    plan: r.plan,
    createdAt: r.created_at,
    lastSeenOn: r.last_seen_on,
    joinedBeta: Boolean(r.joined_beta),
    emailVerified: Boolean(r.email_verified),
    signIn: r.has_password ? 'password' : 'provider',
  };
}
