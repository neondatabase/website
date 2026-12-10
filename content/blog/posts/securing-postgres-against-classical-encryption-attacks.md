---
title: 'Post-quantum TLS for Postgres: Measures to take, and how Neon is secured'
description: What the NSA advisory on RSA and elliptic curve weaknesses means for Postgres, managed Postgres, and Neon
excerpt: >-
  Last week the NSA, CISA and the Office of the National Cyber Director said US
  AI companies had privately reported weaknesses in some cryptographic
  algorithms in use today. If RSA or elliptic curve cryptography gets weaker
  sooner than planned, what happens to Postgres? How hard is it to fix?
date: '2026-12-10T12:00:00'
category: engineering
categories:
  - engineering
authors:
  - neon-team
cover:
  image: >-
    https://cdn.neonapi.io/public/images/pages/blog/securing-postgres-against-classical-encryption-attacks/cover.jpg
  alt: 'A Postgres connection protected by a hybrid post-quantum TLS key exchange'
isFeatured: false
seo:
  title: 'Post-quantum TLS for Postgres: measures to take - Neon'
  description: >-
    How the NSA cryptography advisory affects Postgres TLS, how to enable hybrid
    post-quantum key exchange on Postgres 18 and clients, and what Neon does.
  keywords: []
  noindex: false
  ogTitle: 'Post-quantum TLS for Postgres: Measures to take, and how Neon is secured - Neon'
  ogDescription: >-
    How the NSA cryptography advisory affects Postgres TLS, how to enable hybrid
    post-quantum key exchange on Postgres 18 and clients, and what Neon does.
  image: >-
    https://cdn.neonapi.io/public/images/pages/blog/securing-postgres-against-classical-encryption-attacks/social.jpg
---

As I am sure you have heard by now, last week [the NSA, CISA and the Office of the National Cyber Director said](https://www.nsa.gov/Press-Room/Press-Releases-Statements/Press-Release-View/Article/4662453/joint-statement-from-oncd-nsa-and-cisa-on-recent-advances-in-cryptographic-and/) US AI companies had privately reported weaknesses in some cryptographic algorithms in use today. [Both Anthropic and OpenAI found flaws](https://www.anthropic.com/news/joint-statement-cryptography) in the math behind some of the public key cryptography that protects the internet. They say it is **not an immediate threat** and that the NIST post-quantum standards are not affected. [NIST says it will publish a faster deprecation timeline](https://www.nist.gov/pqc/nist-statement-implications-recent-research-cryptographic-security) for the old algorithms.

So the practical question is: **if RSA or elliptic curve cryptography gets weaker sooner than planned, what happens to Postgres? How hard is it to fix?** Let's answer in three parts: Postgres itself, Postgres from a cloud provider, and Neon.

<Admonition type="important" title="TL;DR for Neon customers">
**Neon is already using post-quantum standards.** Every public Neon endpoint negotiates a hybrid post-quantum key exchange (X25519MLKEM768) over TLS 1.3, on every Postgres version we run. That protects your traffic even if the classical algorithms in the advisory are weakened. Your data at rest and backups use symmetric encryption and are not affected.

**Do I need to do anything?** Nothing on the Neon side. On your side, two things:

1. Use a client that offers post-quantum ciphers: libpq or psycopg on OpenSSL 3.5+, Go 1.24+, Node 24.5+, JDK 27, rustls with aws-lc-rs. Older clients still connect, but with classical key exchange.
2. Keep `channel_binding=require` in your connection string to tie the password to the certificate and add `sslmode=verify-full` and `sslrootcert=system` [where your client supports it](/blog/postgres-needs-better-connection-security-defaults) to verify the server's identity. Alternatively, use `sslmode=verify-full` and [point `sslrootcert` at your system root cert store](/docs/connect/connect-securely#location-of-system-root-certificates). (These options work for psql and libpq-based drivers: other clients or drivers may specify them in other ways.)

This is not an immediate emergency. Nobody has published an attack. The rest of this post explains what the advisory means for Postgres and what to ask any provider.
</Admonition>

## Implications for Postgres everywhere

Postgres relies on [OpenSSL](https://openssl-library.org/) for all cryptography. It's used in three places: the key exchange when establishing a connection, TLS certificates used to verify the database is the one the client expects, and [pgcrypto](/docs/extensions/pgcrypto) (a Postgres extension).

Nothing else uses the kind of encryption that the NSA is talking about. Encryption at rest and encrypted backups use symmetric ciphers like AES. Your data on disk is unaffected by this news.

### Hardening the key exchange

If a bad actor breaks your key exchange encryption AND gets access to your network traffic, they could see everything you are sending to and from the database. The key exchange is a negotiation between client and database. **Both** sides need to support a given algorithm in order to use it.

#### Securing the Postgres side of key exchange

By default, Postgres tells OpenSSL to prefer an X25519 key exchange, or P-256 on versions before 18 if clients support those algorithms. Both rely on 256-bit curves that the [NSA's guidance](https://www.nsa.gov/Press-Room/Press-Releases-Statements/Press-Release-View/Article/4662430/nsa-advises-immediate-transition-to-post-quantum-cryptography-to-protect-nation/) [implies may be at risk](https://words.filippo.io/nsa-advisory/).

For Postgres 18+, this is fixed with a config change to prefer post-quantum algorithms. [Since 2025, OpenSSL has been capable of doing hybrid key exchanges](https://openssl-library.org/news/openssl-3.5-notes/index.html) that use two encryption steps. So you can have the server pair X25519 with [ML-KEM-768](https://csrc.nist.gov/pubs/fips/203/final), a post-quantum algorithm. Here are the Postgres 18+ settings to do this:

```ini
ssl_groups = 'X25519MLKEM768:secp384r1:X25519:secp256r1'
ssl_min_protocol_version = 'TLSv1.3'
```

Both settings reload without a restart. TLS 1.3 is required because the ML-KEM groups only exist in 1.3. The Postgres build has to be linked against OpenSSL 3.5 or newer.

If you self-host Postgres 17 or older, there is no way to enable hybrid key exchange. You have three options: (1) set `ssl_ecdh_curve = 'secp384r1'`, which keeps you on classical cryptography but moves to a curve the NSA still considers acceptable; (2) put a TLS-terminating proxy or pooler in front, such as PgBouncer built against OpenSSL 3.5 or newer; (3) upgrade to Postgres 18. **Older Postgres versions are covered on Neon:** our proxy terminates TLS, not Postgres, so every Postgres version we run already gets the hybrid group. More on that below.

#### Securing the client side of key exchange

Your clients need to offer the hybrid group too, or the connection falls back to classical key exchange. For libpq, that means being linked against OpenSSL 3.5 or newer. Drivers that bundle their own libpq, like the psycopg binary wheels, need a driver release built on OpenSSL 3.5 or newer.

For other stacks:

- Go (pgx): [Go 1.24 or newer](https://go.dev/doc/go1.24), on by default
- Node (pg): [Node 24.5 or newer](https://nodejs.org/en/blog/release/v24.5.0), which ships OpenSSL 3.5
- Java (pgjdbc): [JDK 27, or Oracle JDK 25.0.5 and newer](https://blogs.oracle.com/java/post-quantum-cryptography-in-long-term-support-jdk-releases)
- Rust (tokio-postgres): [rustls with the aws-lc-rs provider](https://github.com/rustls/rustls/releases). The ring provider does not support it
- .NET (Npgsql): follows the OS TLS stack. OpenSSL 3.5 on Linux. [Off by default on Windows](https://learn.microsoft.com/en-us/windows/win32/secauthn/tls-supported-groups-in-windows-11-24h2-and-later)

On the client side, set `sslrootcert=system` or [`sslmode=verify-full`](https://www.postgresql.org/docs/18/libpq-connect.html#LIBPQ-CONNECT-SSLMODE) and `ssl_min_protocol_version=TLSv1.3`. The default sslmode, `prefer`, does not verify the server and will accept a plaintext connection. In fact, [nothing less than verify-full will verify the server](/blog/avoid-mitm-attacks-with-psql-postgres-16).

### Certificates

If a bad actor can get a certificate for your database, AND trick your client into connecting to them, they can impersonate the database and read or alter everything passing in both directions.

If RSA or ECDSA signatures break, every certificate has to be reissued with a different algorithm. [Post-quantum signatures (ML-DSA)](https://csrc.nist.gov/pubs/fips/204/final) exist in OpenSSL 3.5, but certificate authorities and most TLS stacks do not issue or accept them yet. For now the defense is short certificate lifetimes, P-384 or RSA 4096 signatures, verify-full on every client, and the ability to reissue fast. If you use [pgp_pub_encrypt](https://www.postgresql.org/docs/current/pgcrypto.html#PGCRYPTO-PGP-ENC-FUNCS), plan to re-encrypt that data to a new key.

## For hosted Postgres

With a managed database you do not control the server side. The provider picks the OpenSSL version, the certificate, and which settings you can touch. Most providers expose a small, safe subset so you cannot misconfigure TLS. The flip side is that when the safe configuration stops being safe, you depend on the provider to update their side.

Many providers also do not terminate TLS in Postgres at all. Your connection ends at a proxy or connection pooler, and that proxy's TLS library is what determines the connection security. For providers that use proxies or poolers, [`pg_stat_ssl`](https://www.postgresql.org/docs/18/monitoring-stats.html#MONITORING-PG-STAT-SSL-VIEW) inside the database will reflect the configuration of the connection from proxy to database, not client to database.

**Four questions to ask your provider:**

1. Does the endpoint I connect to support TLS 1.3 and X25519MLKEM768 today? If not, when?
2. Can I require TLS 1.3 only?
3. What algorithm signs your certificates, and how fast can you reissue all of them?
4. How are the internal links encrypted: replication, storage, backups?

## For Neon

Neon's answers to the questions:

1. **TLS 1.3 and X25519MLKEM768 today?** Yes, on every public Neon endpoint, regardless of Postgres version.
2. **TLS 1.3 only?** Not on the server side, we still accept TLS 1.2. Customers must enforce it client-side with `ssl_min_protocol_version=TLSv1.3`.
3. **Certificates?** We've upgraded to ECDSA P-384, issued automatically with short lifetimes.
4. **Internal network hops?** Neon uses built-in network encryption provided by our cloud providers, like Nitro on AWS, to ensure traffic between internal nodes is encrypted. Storage traffic to S3 is over HTTPS, and [S3 endpoints support the same X25519MLKEM768 hybrid key exchange over TLS 1.3](https://docs.aws.amazon.com/AmazonS3/latest/userguide/UsingEncryptionInTransit.PQ-TLS.html) in every region.

[At Neon, our proxy terminates TLS for every Postgres connection](/docs/connect/connect-securely), including the serverless driver's HTTP and WebSocket connections. It speaks TLS 1.3 and 1.2. Over TLS 1.3, the proxy and every other public Neon endpoint (the serverless driver, the Data API, Managed Better Auth, Functions, the AI Gateway, Object Storage and telemetry ingest) prefer the hybrid post-quantum key exchange X25519MLKEM768.

Because the proxy, not Postgres, terminates TLS, **this works on every Postgres version we run, not just 18**. There is nothing to configure on Neon. If your client offers the hybrid group (see the client list above), you get it. But older clients fall back to classical X25519.

We still accept TLS 1.2 for older clients, with classical key exchange only. Set `ssl_min_protocol_version=TLSv1.3` on your client to refuse it.

Our endpoint certificates in AWS regions use ECDSA P-384 keys and are issued automatically with short lifetimes. That is a stronger classical algorithm, not a post-quantum one. Post-quantum certificates are not available from public certificate authorities yet, so for certificates our defense is the same one we recommend above: short lifetimes, verify-full and `channel_binding=require` on every client, and the ability to reissue fast.

## Playbook for securing your database connectivity in the event of a weakness in older encryption algorithms

Here's a set of steps you can plan for regardless of what provider you use:

- List every driver version and runtime that connects to your database, including replication and FDW links
- Upgrade the ones that cannot do TLS 1.3 and hybrid key exchange
- Set verify-full and a TLS 1.3 minimum on every client
- Ask your provider the four questions above
- Check what your connections actually negotiate. The TLS version and cipher suite do not tell you the key exchange group. Your TLS library's debug output does (or in Wireshark, check the key share extension in the ServerHello record).

**None of this is an emergency.** The weaknesses have always existed and nobody has published an attack, and the NSA's own advisory still names RSA 3072 and ECDSA P-384 as acceptable classical fallbacks. But NIST has said the deprecation timeline for the older algorithms is getting shorter, and the fix for the part that matters most, the wire, is a config change and some driver upgrades.
