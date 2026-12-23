# Security

To report a vulnerability, see [SECURITY.md](../SECURITY.md). To expose an instance, start
with [Deployment](ops/deployment.md): several protections below depend on HTTPS and on the
proxy being configured as described there.

## What is protected

- **Separate credentials.** Authors, readers and API tokens use distinct credentials, and one
  never works in place of another.
- **Secrets at rest.** The author password is hashed with argon2id. Sessions, tokens and share
  links are stored as hashes. Share links are also kept encrypted, so that an author can copy
  one again, with a key derived from `SESSION_SECRET`.
- **Several authors** on one instance never see each other's reports, data, shares or tokens.
  Trying to reach one answers "not found".
- **Shares** are checked at every page load: revoking or expiring one cuts access at the next
  request. Every closed or unknown link gives the same answer, so nobody can learn whether a
  report exists.
- **Email links** work once, and only after a click on a button, so a mail scanner that opens
  them does not use them up.
- **Report content** is always escaped, whoever or whatever wrote it. Images are recognised by
  their content, and SVG is refused.
- **Pages** carry a Content-Security-Policy and load nothing from third parties.
- **Attempts** to sign in, verify an address or use a token are rate limited, per address and
  overall.
- **Outbound calls** go only to the mail relay and the model endpoint you configure.
- **Logs** mask secrets and share links.

## What is not

- **Reading levels are not access control.** Every level is in the page sent to the reader. Put
  confidential content in another report.
- **Without email, a link is the only key.** Anyone who receives it can read the report until it
  expires or is revoked.
- **API tokens do not expire.** Revoke the ones you no longer use.
- **There is no storage quota.** An author, or someone holding their token, can fill the disk.
  Watch it when several authors share an instance.
- **The overall sign-in limit is shared.** Many addresses failing on purpose can delay a
  legitimate sign-in. A limit at the proxy helps.
- **The operator sees everything.** Reports are not encrypted in the database or in
  [backups](ops/backup.md).

## Personal data

The access history holds readers' email addresses and the time of their visits. It is kept
until you set `ACCESS_RECORD_RETENTION_DAYS`: see
[Configuration](configuration.md#purge-job-knobs).
