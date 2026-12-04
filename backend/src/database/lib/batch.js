export function buildBatches(table, specs, rows, batchSize = 500) {
  const columnSql = specs.map((spec) => (typeof spec === 'string' ? spec : spec.column)).join(', ');
  const statements = [];

  for (let start = 0; start < rows.length; start += batchSize) {
    const slice = rows.slice(start, start + batchSize);
    const params = [];
    const tuples = slice.map((row) => {
      const parts = specs.map((spec) => {
        if (typeof spec === 'string') {
          params.push(row[spec]);
          return `$${params.length}`;
        }
        const values = spec.params(row);
        const placeholders = values.map((value) => {
          params.push(value);
          return `$${params.length}`;
        });
        return spec.expr(placeholders);
      });
      return `(${parts.join(', ')})`;
    });
    statements.push({
      sql: `INSERT INTO ${table} (${columnSql}) VALUES ${tuples.join(', ')}`,
      params,
    });
  }

  return statements;
}

export async function runStatements(client, statements) {
  for (const statement of statements) {
    await client.query(statement.sql, statement.params);
  }
}
