---
title: Connect to Neon securely
subtitle: Learn how to connect to Neon securely when using a connection string
summary: >-
  Neon enforces SSL/TLS on every connection and rejects unencrypted clients.
  Three `sslmode` levels (`require`, `verify-ca`, `verify-full`) are supported,
  along with `channel_binding=require` for SCRAM-SHA-256-PLUS mutual
  authentication against man-in-the-middle attacks. Use this page to configure
  a secure Postgres connection string for psql, psycopg2, JDBC, or any driver
  that needs a CA root certificate. With libpq 16 or later, use
  `sslrootcert=system` to verify against your operating system's trusted
  roots. OS-specific root certificate locations for Debian/Ubuntu, CentOS,
  macOS, Windows, and Android are included for older clients and Windows.
enableTableOfContents: true
isDraft: false
redirectFrom:
  - /docs/security/secure-connections
updatedOn: '2026-12-09T18:28:49.393Z'
---

Neon requires that all connections use SSL/TLS encryption to ensure that data sent over the Internet cannot be viewed or manipulated by third parties. Neon rejects connections that do not use SSL/TLS, behaving in the same way as standalone Postgres with only `hostssl` records in a `pg_hba.conf` configuration file.

However, there are different levels of protection when using SSL/TLS encryption, which you can configure by appending an `sslmode` parameter to your connection string.

## Connection modes

When connecting to Neon or any Postgres database, the `sslmode` parameter setting determines the security of the connection. You can append the `sslmode` parameter to your Neon connection string as shown:

```text shouldWrap
postgresql://[user]:[password]@[neon_hostname]/[dbname]?sslmode=verify-full
```

Neon supports the following `sslmode` settings, in order of least to most secure.

| sslmode       | Description                                                                                                                                                    |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `require`     | Encryption is required. The client doesn't verify the server's certificate, unless a root certificate file is present, in which case it acts like `verify-ca`. |
| `verify-ca`   | Encryption is required, and the client verifies that the server's certificate is signed by a trusted certificate authority (CA).                               |
| `verify-full` | Encryption is required, the client verifies that the server's certificate is signed by a trusted CA, and the server's host name must match the certificate.    |

The choice of which mode to use depends on the specific security requirements of the application and the level of risk that you are willing to tolerate. Neon recommends that you always use `verify-full` mode, which ensures the highest level of security and protects against a wide range of attacks including man-in-the-middle attacks. The following sections describe how to configure connections using `verify-full` mode.

`verify-ca` and `verify-full` need a set of trusted root certificates to check the server's certificate against. Use your operating system's trusted roots rather than a specific root certificate file. Neon's server certificates come from a public CA, and the root they chain to can change over time. Your operating system's root store already trusts it.

## Channel binding for enhanced security

`channel_binding=require` is a security parameter that ensures the client and server mutually authenticate each other using SCRAM-SHA-256-PLUS. This helps protect against man-in-the-middle attacks, even when using `sslmode=require` alone.

With `sslmode=require`, the connection is encrypted, but the client doesn't check the server's certificate. Channel binding ties your password authentication to that specific TLS connection, so a server in the middle can't relay it. That's why the connection strings Neon gives you, from the Console, CLI, MCP server, and API, include both parameters.

Channel binding is optional. A connection string without it still connects, encrypted and authenticated with SCRAM-SHA-256. To keep the same protection without channel binding, use `sslmode=verify-full` instead, as described below.

Your client library has to support channel binding:

- `psql` and other clients built on libpq, the Postgres client library, need libpq 13 or later. This is the version installed on your machine, not your Neon Postgres version. Older clients fail with an `invalid connection option` error. Run `psql --version` to check.
- Some tools don't support channel binding and fail when the parameter is present. For example, `pgloader` throws an error, so the [SQLite migration guide](/docs/import/migrate-sqlite) removes it.
- Some drivers and ORMs reject parameters they don't recognize or use their own names for them. For example, JDBC uses `channelBinding`, and Npgsql uses `Channel Binding=Require`.

If a tool fails with an error that mentions `channel_binding` or an unknown connection option, remove `&channel_binding=require` from the connection string and use `sslmode=verify-full` instead.

The required configuration for your connection depends on the client you are using.

## Connect from the psql client

With `psql` 16 or later, or any client built on libpq 16 or later, add `sslrootcert=system` to your connection string. libpq then verifies the server's certificate against your operating system's trusted roots:

```text shouldWrap
postgresql://[user]:[password]@[neon_hostname]/[dbname]?sslmode=verify-full&sslrootcert=system
```

`sslrootcert=system` turns on `verify-full` by default, and libpq rejects weaker modes such as `require` when you use it. You can also set it for every connection in your shell:

```bash
export PGSSLROOTCERT=system
```

With an older libpq, set `PGSSLROOTCERT` to the path of your operating system's root certificate bundle instead:

```bash
export PGSSLROOTCERT="/etc/ssl/certs/ca-certificates.crt"
```

Refer to [Location of system root certificates](#location-of-system-root-certificates) below to find the bundle path for your operating system. Run `psql --version` to check your version.

<Admonition type="note" title="Windows">
`sslrootcert=system` doesn't work with `psql` on Windows. libpq loads the default root store of OpenSSL, which doesn't read the Windows certificate store. Download a root certificate bundle and set `PGSSLROOTCERT` to its path instead, as described for [Windows](#location-of-system-root-certificates) below.
</Admonition>

## Connect from other clients

If the client application uses a popular Postgres client library, such as `psycopg2` for Python or JDBC for Java, the library typically provides built-in support for SSL/TLS encryption and verification, allowing you to configure an `sslmode` setting in the connection parameters. For example:

```python
import psycopg2

conn = psycopg2.connect(
    dbname='dbname',
    user='alex',
    password='AbC123dEf',
    host='ep-cool-darkness-123456.us-east-2.aws.neon.tech',
    port='5432',
    sslmode='verify-full',
    sslrootcert='system'
)
```

`sslrootcert='system'` needs psycopg2 to be built against libpq 16 or later. With an older libpq, set `sslrootcert` to the path of your operating system's root certificate bundle.

However, if your client application uses a non-standard Postgres client, SSL/TLS may not be enabled by default. In this case, you must manually configure the client to use SSL/TLS and specify an `sslmode` configuration. Refer to the client or the client's driver documentation for how to use your operating system's root certificates.

## Check that a connection is encrypted

Neon's proxy terminates SSL/TLS for every connection, direct and pooled. Postgres on your compute sees the connection from the proxy, not from your client, so server-side checks report it as unencrypted:

```sql
SELECT ssl, version FROM pg_stat_ssl WHERE pid = pg_backend_pid();
```

```text
 ssl | version
-----+---------
 f   |
```

`SHOW ssl` returns `off` for the same reason. Neither result means your client connected without encryption. The proxy rejects a client that doesn't use SSL/TLS before it reaches Postgres:

```text
ERROR:  connection is insecure (try using `sslmode=require`)
```

Check encryption from the client instead. In `psql`, run `\conninfo`:

```text
SSL connection (protocol: TLSv1.3, cipher: TLS_AES_256_GCM_SHA384, compression: off, ALPN: postgresql)
```

To also verify the certificate and hostname of the server your client connects to, use `sslmode=verify-full`.

### Location of system root certificates

If your client doesn't support `sslrootcert=system`, point it to your operating system's root store. A root store is a bundle of root certificates from trusted certificate authorities (CAs) that ships with your operating system. It includes the roots that Neon's certificates chain to, so you don't need to download a separate root certificate.

The location of the root store varies by operating system or distribution. Here are some locations where you might find the required root certificates on popular operating systems:

- Debian, Ubuntu, Gentoo, etc.

  ```bash
  /etc/ssl/certs/ca-certificates.crt
  ```

- CentOS, Fedora, RedHat

  ```bash
  /etc/pki/tls/certs/ca-bundle.crt
  ```

- OpenSUSE

  ```bash
  /etc/ssl/ca-bundle.pem
  ```

- Alpine Linux

  ```bash
  /etc/ssl/cert.pem
  ```

- Android

  ```bash
  /system/etc/security/cacerts
  ```

- macOS:

  ```bash
  /etc/ssl/cert.pem
  ```

- Windows

  Windows does not provide a file containing the CA roots that can be used by your driver. However, many popular programming languages used on Windows like C#, Java, or Go do not require the CA root path to be specified and will use the Windows internal system roots by default.

  However, if you are using a language that requires specifying the CA root path, such as C or PHP, you can obtain a bundle of root certificates from the Mozilla CA Certificate program provided by the Curl project. You can download the bundle at [https://curl.se/docs/caextract.html](https://curl.se/docs/caextract.html). After downloading the file, you will need to configure your driver to point to the bundle.

The system root certificate locations listed above may differ depending on the version, distribution, and configuration of your operating system. If you do not find the root certificates in these locations, refer to your operating system documentation.

<NeedHelp/>
