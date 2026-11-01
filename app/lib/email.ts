import { Resend } from "resend";
import { logger } from "./logger";

// Wraps Resend so local dev can't email real people:
// - No RESEND_API_KEY: emails are logged (with their links) instead of sent.
// - EMAIL_REDIRECT_TO set: every email goes to that address instead.

export interface Email {
	to: string;
	subject: string;
	html: string;
}

const apiKey = process.env.RESEND_API_KEY;
const resend = apiKey ? new Resend(apiKey) : null;
const redirectTo = process.env.EMAIL_REDIRECT_TO;

function prepare(email: Email) {
	return {
		from: process.env.RESEND_FROM_EMAIL!,
		...email,
		to: redirectTo || email.to,
		subject: redirectTo ? `[to ${email.to}] ${email.subject}` : email.subject,
	};
}

function logInstead(email: Email) {
	const links = [...email.html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
	logger.info("email not sent (RESEND_API_KEY unset)", {
		to: email.to,
		subject: email.subject,
		links,
	});
}

export async function sendEmail(email: Email) {
	if (!resend) return logInstead(email);
	await resend.emails.send(prepare(email));
}

export async function sendEmails(emails: Email[]) {
	if (!resend) return emails.forEach(logInstead);
	await resend.batch.send(emails.map(prepare));
}
