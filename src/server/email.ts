// How every email looks. Mail apps only understand old HTML, so it's tables and inline styles
export type Email = { subject: string; before: string; button: string; url: string; after: string;
  /** a list under the words, like how each part of the site is doing */ rows?: [name: string, word: string, color: string][];
  /** an unsubscribe button's link */ stop?: string };

const escape = (s: string) => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);

export const asText = ({ before, rows, url, after, stop }: Email) => `${before}\n${rows ? `\n${rows.map(([name, word]) => `${name}: ${word}`).join("\n")}\n\n` : ""}${url}\n\n${after}${stop ? `\nUnsubscribe: ${stop}` : ""}`;

export const asHtml = (email: Email, site: string) => {
  const [subject, before, button, url, after] = [email.subject, email.before, email.button, email.url, email.after].map(escape);
  const font = "font-family: 'Segoe UI', system-ui, -apple-system, Roboto, Helvetica, Arial, sans-serif";
  const rows = email.rows ? `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top: 20px">${email.rows.map(([name, word, color]) => `
<tr><td class="text line" style="padding: 10px 0; border-top: 1px solid #d6d6d6; ${font}; font-size: 16px; color: #000">${escape(name)}</td>
<td class="text line" align="right" style="padding: 10px 0; border-top: 1px solid #d6d6d6; ${font}; font-size: 16px; color: #000; white-space: nowrap"><span style="display: inline-block; width: 10px; height: 10px; margin-right: 8px; border-radius: 2px; background: ${color}"></span>${escape(word)}</td></tr>`).join("")}
</table>` : "";
  const stop = email.stop ? `<td width="8"></td><td class="edge" style="border: 1px solid #767676; border-radius: 4px">
<a href="${escape(email.stop)}" class="text" style="display: inline-block; padding: 11px 20px; ${font}; font-size: 16px; font-weight: 600; color: #000; text-decoration: none">Unsubscribe</a>
</td>` : "";
  // the normal logo has a white background, so it still shows in apps that force dark mode
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${subject}</title>
<style>
@media (prefers-color-scheme: dark) {
  .page { background: #111 !important; }
  .card { background: #1c1c1c !important; }
  .text { color: #fff !important; }
  .quiet { color: #bdbdbd !important; }
  .link { color: #4cc985 !important; }
  .line { border-color: #424242 !important; }
  .edge { border-color: #8f8f8f !important; }
}
</style>
</head>
<body class="page" style="margin: 0; padding: 0; background: #ebebeb">
<div style="display: none; max-height: 0; overflow: hidden">${before}</div>
<table role="presentation" class="page" width="100%" cellpadding="0" cellspacing="0" style="background: #ebebeb">
<tr><td align="center" style="padding: 24px 12px">
<table role="presentation" class="card" width="100%" cellpadding="0" cellspacing="0" style="max-width: 520px; background: #fff; border-top: 4px solid #0b7a3e; border-radius: 4px">
<tr><td style="padding: 28px 28px 0">
<a href="${site}" style="text-decoration: none"><picture><source srcset="${site}/logo-dark.png" media="(prefers-color-scheme: dark)"><img src="${site}/logo.png" width="220" height="53" alt="RunThisThing" class="link" style="display: block; border: 0; ${font}; font-size: 24px; font-weight: 700; font-style: italic; color: #0b7a3e"></picture></a>
</td></tr>
<tr><td class="text" style="padding: 24px 28px 0; ${font}; font-size: 16px; line-height: 1.5; color: #000">
<h1 style="margin: 0 0 8px; font-size: 24px; line-height: 1.25">${subject}</h1>
<p style="margin: 0; overflow-wrap: anywhere">${before}</p>${rows}
</td></tr>
<tr><td style="padding: 24px 28px">
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td bgcolor="#0b7a3e" style="border-radius: 4px">
<a href="${url}" style="display: inline-block; padding: 12px 24px; ${font}; font-size: 16px; font-weight: 600; color: #fff; text-decoration: none">${button}</a>
</td>${stop}</tr></table>
</td></tr>
<tr><td class="quiet" style="padding: 0 28px 28px; ${font}; font-size: 14px; line-height: 1.5; color: #4a4a4a">
<p style="margin: 0 0 20px">${after}</p>
<p class="line" style="margin: 0; padding-top: 16px; border-top: 1px solid #d6d6d6; font-size: 12px; overflow-wrap: anywhere; word-break: break-word">Button not working? Open this link:<br><a href="${url}" class="link" style="color: #0b7a3e">${url}</a></p>
</td></tr>
</table>
<p class="quiet" style="margin: 16px 0 0; ${font}; font-size: 12px; color: #4a4a4a">Need help? <a href="mailto:help@runthisthing.com" class="link" style="color: #0b7a3e">help@runthisthing.com</a></p>
</td></tr>
</table>
</body>
</html>`;
};
