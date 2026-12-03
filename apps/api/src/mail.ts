/**
 * Emails Finken sends: confirming an address, and resetting a password.
 *
 * - With SMTP_URL set (required in staging and production), they go
 *   through that mail server, which can be one you run yourself.
 * - Without it (development and tests), nothing leaves the computer: the
 *   email is written to the server's log, and kept in a short list that
 *   only a development server shows (GET /v1/dev/mail).
 *
 * Emails never contain amounts or records, only the link.
 */
import nodemailer from 'nodemailer';

export interface Email {
  to: string;
  subject: string;
  text: string;
  /** The link in the email, kept separately for the development list. */
  link: string;
}

export interface Mailer {
  send(email: Email): Promise<void>;
  /** Development only: the most recent emails. */
  recent?(): Email[];
}

export function logMailer(log: (line: string) => void = (line) => console.log(line)): Mailer {
  const kept: Email[] = [];
  return {
    async send(email) {
      kept.unshift(email);
      kept.length = Math.min(kept.length, 50);
      log(`[email to ${email.to}] ${email.subject}: ${email.link}`);
    },
    recent: () => [...kept],
  };
}

export function smtpMailer(url: string, from: string): Mailer {
  const transport = nodemailer.createTransport(url);
  return {
    async send(email) {
      await transport.sendMail({ from, to: email.to, subject: email.subject, text: email.text });
    },
  };
}

export const verifyEmail = (to: string, name: string, link: string): Email => ({
  to,
  link,
  subject: 'Confirm your email for Finken',
  text: `Hello${name ? ` ${name}` : ''},\n\nConfirm this is your email address for Finken by opening this link:\n\n${link}\n\nThe link works once, for 48 hours. If you did not create a Finken account, you can ignore this email.\n\nFinken`,
});

/** An invitation to the closed beta. The link opens Finken with the code filled in (after #, so it is never sent to the server). */
export const inviteEmail = (to: string, code: string, appUrl: string, days?: number): Email => {
  const link = `${appUrl.replace(/\/+$/, '')}/#invite=${encodeURIComponent(code)}`;
  return {
    to,
    link,
    subject: 'Your invitation to Finken',
    text: `Hello,\n\nYou are invited to try Finken, a money app for you, your family and your business, in its closed beta.\n\nYour invite code: ${code}\n\nTo join:\n1. Open ${link}\n2. Create your account, or sign in if you have one.\n3. Enter the code when Finken asks for it. If you opened the link above, it is already filled in.\n\nThe code is for you alone and works once${days ? `, for ${days} days` : ''}.\n\nFinken`,
  };
};

const SPACE_ROLE_TEXT = { editor: 'add and change its records', accountant: 'review it as its accountant', viewer: 'see it' } as const;

/** An invitation to someone else's Space. The link opens Finken's join screen with the code filled in. */
export const spaceInviteEmail = (to: string, invite: { from: string; space: string; role: keyof typeof SPACE_ROLE_TEXT; code: string; appUrl: string; days: number }): Email => {
  const link = `${invite.appUrl.replace(/\/+$/, '')}/more/spaces?join=${encodeURIComponent(invite.code)}`;
  return {
    to,
    link,
    subject: `${invite.from} shared a Space with you on Finken`,
    text: `Hello,

${invite.from} invited you to the Space "${invite.space}" on Finken, so you can ${SPACE_ROLE_TEXT[invite.role]}.

Your code: ${invite.code}

To join, open ${link}
Sign in, or create a Finken account first if you do not have one, and the code is filled in for you.

The code works once, for ${invite.days} days. If you were not expecting this, you can ignore it.

Finken`,
  };
};

export const resetEmail = (to: string, link: string): Email => ({
  to,
  link,
  subject: 'Set a new Finken password',
  text: `Someone asked to set a new password for the Finken account with this email.\n\nTo choose a new password, open this link:\n\n${link}\n\nThe link works once, for 30 minutes, and signs you out of every device. If it was not you, ignore this email: your password has not changed.\n\nFinken`,
});
