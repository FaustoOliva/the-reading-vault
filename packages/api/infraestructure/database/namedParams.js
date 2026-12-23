/**
 * Named parameter compiler.
 *
 * Repositories write SQL with `@name` placeholders (driver-agnostic and
 * readable). PostgreSQL only accepts positional `$1..$n`, so the adapter
 * compiles the named form into positional form at query time.
 *
 * - String literals, line comments and block comments are left untouched.
 * - The same name reused in several places shares one positional parameter.
 * - A placeholder with no provided value fails fast instead of sending NULL.
 */

const NAME_START = /[A-Za-z_]/;
const NAME_CHAR = /[A-Za-z0-9_]/;

export function compileNamedParams(sql, params = {}) {
  const values = [];
  const indexByName = new Map();
  const provided = new Set(Object.keys(params));
  let text = "";
  let i = 0;

  while (i < sql.length) {
    const ch = sql[i];

    // Single-quoted string literal: copy verbatim, honouring '' escapes.
    if (ch === "'") {
      let j = i + 1;
      while (j < sql.length) {
        if (sql[j] === "'") {
          if (sql[j + 1] === "'") {
            j += 2;
            continue;
          }
          break;
        }
        j += 1;
      }
      const end = Math.min(j + 1, sql.length);
      text += sql.slice(i, end);
      i = end;
      continue;
    }

    // Line comment
    if (ch === "-" && sql[i + 1] === "-") {
      const end = sql.indexOf("\n", i);
      const stop = end === -1 ? sql.length : end;
      text += sql.slice(i, stop);
      i = stop;
      continue;
    }

    // Block comment
    if (ch === "/" && sql[i + 1] === "*") {
      const end = sql.indexOf("*/", i + 2);
      const stop = end === -1 ? sql.length : end + 2;
      text += sql.slice(i, stop);
      i = stop;
      continue;
    }

    // Named parameter
    if (ch === "@" && NAME_START.test(sql[i + 1] ?? "")) {
      let j = i + 2;
      while (j < sql.length && NAME_CHAR.test(sql[j])) j += 1;
      const name = sql.slice(i + 1, j);

      if (!provided.has(name)) {
        throw new Error(`No value provided for SQL parameter @${name}`);
      }

      let position = indexByName.get(name);
      if (position === undefined) {
        values.push(params[name] === undefined ? null : params[name]);
        position = values.length;
        indexByName.set(name, position);
      }

      text += `$${position}`;
      i = j;
      continue;
    }

    text += ch;
    i += 1;
  }

  return { text, values };
}
