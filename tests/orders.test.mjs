import test from "node:test";
import assert from "node:assert/strict";
import { snapshot } from "../prototype/static/orders/fixtures.mjs";
import {
  trace,
  catalog,
  relations,
  modes,
  roles,
} from "../prototype/static/orders/model.mjs";
import { flow, ontology } from "../prototype/static/orders/graph.mjs";

test("each registered relationship resolves to a unique source record", () => {
  const db = snapshot();
  assert.deepEqual(Object.keys(catalog).sort(), Object.keys(db).sort());
  for (const [parent, child, fk] of relations) {
    const ids = new Set(db[parent].map((r) => r.id));
    assert.equal(ids.size, db[parent].length);
    for (const row of db[child]) assert.ok(ids.has(row[fk]), row.id);
  }
});

test("two receipts and two billing items do not multiply the invoice balance", () => {
  const db = snapshot();
  const ctx = trace(db, "SO-10482");
  assert.deepEqual(ctx.totals, {
    ordered: 48000,
    shipped: 48000,
    billed: 36000,
    paid: 30000,
    unshipped: 0,
    unbilled: 12000,
    open: 6000,
    overdue: 6000,
  });
  assert.equal(ctx.balances[0].daysLate, 6);
  assert.equal(ctx.rows.bills.length, 2);
  assert.equal(ctx.rows.receipts.length, 2);
  assert.equal(ctx.rows.notes[0].delivery, "DL-8042");
  db.receipts[0].amount += 3000;
  assert.equal(trace(db, "SO-10482").totals.overdue, 3000);
  db.invoices[0].due = "2026-12-01";
  assert.equal(trace(db, "SO-10482").totals.overdue, 0);
});

test("six orders separate incomplete delivery, billing hold, open and past due", () => {
  const db = snapshot();
  assert.deepEqual(
    db.orders.map(({ id }) => {
      const { unshipped, unbilled, open, overdue } = trace(db, id).totals;
      return [unshipped, unbilled, open, overdue];
    }),
    [
      [0, 12000, 6000, 6000],
      [0, 0, 0, 0],
      [12000, 0, 18000, 0],
      [0, 14400, 0, 0],
      [0, 0, 34000, 34000],
      [12400, 0, 0, 0],
    ],
  );
});

test("withheld answers skip receipt reads, including the exported evidence", () => {
  const db = snapshot();
  Object.defineProperty(db, "receipts", {
    get() {
      assert.fail("receipt read");
    },
  });
  for (const [role, mode, expected] of [
    [roles[1], modes[0], "restricted"],
    [roles[0], modes[1], "stale"],
    [roles[0], modes[2], "broken link"],
  ]) {
    const ctx = trace(db, "SO-10482", role, mode);
    assert.equal(ctx.decision, expected);
    assert.equal(ctx.totals.paid, null);
    assert.equal(ctx.totals.overdue, null);
    assert.equal(ctx.balances[0].open, null);
    assert.equal(ctx.reads.includes("receipts"), false);
    assert.equal(ctx.rows.receipts, undefined);
    assert.equal(ctx.evidence.receipts, undefined);
    assert.doesNotMatch(JSON.stringify(ctx), /RC-9321/);
    assert.equal(ctx.totals.billed, expected === "broken link" ? null : 36000);
  }
});

test("an invoice item referencing a different order is quarantined", () => {
  const db = snapshot();
  db.bills[0].shipment = db.shipments.at(-1).id;
  assert.equal(trace(db, "SO-10482").decision, "broken link");
});

test("all role, order and scenario combinations render without changing the snapshot", () => {
  const db = snapshot();
  for (const { id } of db.orders)
    for (const role of roles)
      for (const mode of modes) {
        const ctx = trace(db, id, role, mode);
        assert.match(flow(ctx, ""), new RegExp(id));
        assert.equal((ontology(ctx, "").match(/data-node=/g) || []).length, 10);
        assert.doesNotMatch(flow(ctx, ""), /NaN|undefined/);
      }
  assert.deepEqual(db, snapshot());
  assert.throws(() => trace(db, "SO-10482", "anonymous"));
  assert.throws(() => trace(db, "SO-10482", roles[0], "invalid"));
  assert.throws(() => trace(db, "nonexistent"));
});

test("record edges connect only resolved, readable endpoints", () => {
  const db = snapshot();
  const verified = trace(db, "SO-10482");
  assert.ok(
    verified.links.some((l) => l.from === "INV-7681" && l.to === "RC-9321"),
  );
  assert.ok(
    verified.links.some((l) => l.from === "DL-8042" && l.to === "N-631"),
  );
  const broken = trace(db, "SO-10482", roles[0], modes[2]);
  assert.ok(!broken.links.some((l) => l.from.includes("UNKNOWN")));
  assert.ok(!broken.links.some((l) => l.via === "receipts.invoice"));
  assert.ok(
    broken.links.some((l) => l.from === "DL-8041/20" && l.to === "INV-7681/20"),
  );
});
