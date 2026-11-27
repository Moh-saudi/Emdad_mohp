import test from "node:test";
import assert from "node:assert/strict";
import { moneyToArabicWords, numberToArabicWords, formatDate } from "../format.ts";

test("numberToArabicWords handles zero, units, tens, hundreds", () => {
  assert.equal(numberToArabicWords(0), "صفر");
  assert.equal(numberToArabicWords(5), "خمسة");
  assert.equal(numberToArabicWords(25), "خمسة وعشرون");
  assert.equal(numberToArabicWords(200), "مئتان");
  assert.equal(numberToArabicWords(342), "ثلاثمائة واثنان وأربعون");
});

test("numberToArabicWords handles thousands and millions", () => {
  assert.equal(numberToArabicWords(1000), "ألف");
  assert.equal(numberToArabicWords(2000), "ألفان");
  assert.equal(numberToArabicWords(1500000), "مليون وخمسمائة ألف");
  assert.equal(numberToArabicWords(490000000), "أربعمائة وتسعون مليون");
});

test("moneyToArabicWords handles pounds and piastres", () => {
  assert.equal(moneyToArabicWords(1), "واحد جنيه مصري فقط لا غير");
  assert.equal(moneyToArabicWords(2), "اثنان جنيهان مصريان فقط لا غير");
  assert.equal(
    moneyToArabicWords(1250.5),
    "ألف ومئتان وخمسون جنيهاً مصرياً وخمسون قرشاً فقط لا غير"
  );
  assert.equal(
    moneyToArabicWords("5000000.05"),
    "خمسة ملايين جنيهاً مصرياً وخمسة قروش فقط لا غير"
  );
});

test("formatDate displays Gregorian DD/MM/YYYY", () => {
  assert.equal(formatDate("2026-07-05"), "05/07/2026");
  assert.equal(formatDate(null), "—");
});
