export const credential = /-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----[\s\S]*?(?:-----END (?:[A-Z0-9 ]+ )?PRIVATE KEY-----|$)|\b(?:gh[pousr]_|github_pat_|sb_secret_|sk-(?:proj-|ant-)?)\S{20,}|\bAIza[0-9A-Za-z_-]{35}\b/;
export const redactRunText = (text: string) => text.replace(new RegExp(credential.source, 'g'), '[credential removed]');
