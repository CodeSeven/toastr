# Security Policy

toastr is in maintenance mode. Only critical security issues in the latest 3.x release will be considered.

## Reporting a Vulnerability

Please report vulnerabilities privately through GitHub's [Report a vulnerability](https://github.com/CodeSeven/toastr/security/advisories/new) form rather than a public issue.

## Known Behavior

`escapeHtml` defaults to `true` from 3.0.0. Setting it to `false` renders the title and message as HTML, which is only safe for content you wrote yourself. The `closeHtml` option is always rendered as HTML and must never contain untrusted text.

Versions before 3.0.0 render HTML by default. If you cannot upgrade, set `toastr.options.escapeHtml = true`.
