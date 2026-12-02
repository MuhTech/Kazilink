# AI endpoint security notes

The AI server functions validate and bound request payloads before invoking Gemini:

- Resume text is limited to 12,000 characters.
- Career chat accepts at most 10 history messages, each at most 3,000 characters, and a current message up to 4,000 characters.
- Job and candidate lists are limited to 20 records.
- Each JSON record is limited to approximately 12 KB when serialized.
- Each AI function has a process-local limit of 30 requests per minute.

## Important production limitation

The in-process request counter is only a burst guard. It is not a distributed per-user or per-IP rate limiter: serverless instances can scale independently and counters reset on cold starts. It must not be treated as the sole production abuse control.

Before opening public traffic, configure rate limiting at the deployment edge/WAF (or use a shared Redis/database-backed limiter) and monitor Gemini usage with provider-side quotas and alerts.

## Authentication and authorization

The current browser authentication flow stores Supabase sessions in browser storage. The AI server functions do not yet receive a verifiable server-side session, so this change does not claim to enforce user authentication or employer/admin roles. In particular, candidate ranking should only be exposed to authorized employer/recruiter accounts after server-side session verification and ownership checks are implemented. Do not use client-supplied candidate records as authoritative data for hiring decisions.
