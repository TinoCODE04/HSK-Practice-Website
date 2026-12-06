import test from "node:test";
import assert from "node:assert/strict";
import { idiomIndex, idiomDetail, globalSearch } from "../lib/repository";
import { getPool } from "../lib/db";
import { GET } from "../app/api/catalog/route";
import { NextRequest } from "next/server";

test(
  "PostgreSQL idiom catalog provides lightweight summaries, safe normalized search and level-independent routes",
  { skip: !process.env.DATABASE_URL },
  async () => {
    try {
      const rows = await idiomIndex();
      assert.equal(rows.length, 130);
      assert.ok(rows.every((row) => !("examples" in row) && !("level" in row)));
      const result = await idiomIndex("yijuliangde");
      assert.equal(result[0]?.term, "一举两得");
      assert.equal((await idiomIndex("yī jǔ liǎng dé"))[0]?.id, result[0].id);
      assert.equal((await idiomIndex("一舉兩得"))[0]?.id, result[0].id);
      assert.ok(
        (await idiomIndex("揠苗助长")).some((row) => row.term === "拔苗助长"),
      );
      const detail = await idiomDetail(result[0].id);
      assert.equal(detail?.examples.length, 3);
      assert.ok(
        (await idiomIndex(detail!.definitionEn.slice(0, 40))).some(
          (row) => row.id === detail!.id,
        ),
      );
      assert.ok(
        (await idiomIndex(detail!.definitionTh.slice(0, 24))).some(
          (row) => row.id === detail!.id,
        ),
      );
      assert.equal(await idiomDetail("idiom-does-not-exist"), null);
      for (const input of ["%", "_", "\\", "' OR 1=1 --"])
        assert.equal((await idiomIndex(input)).length, 0);
      assert.ok(
        (await globalSearch("一举两得")).idioms.some(
          (row) => row.id === result[0].id,
        ),
      );
      for (const level of ["4", "5", "6", "invalid"]) {
        const response = await GET(
          new NextRequest(
            `http://localhost/api/catalog?type=idioms&level=${level}`,
          ),
        );
        assert.equal(response.status, 200);
        assert.equal((await response.json()).data.length, 130);
      }
    } finally {
      await getPool().end();
    }
  },
);
