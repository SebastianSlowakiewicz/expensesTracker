import { assertEquals } from "jsr:@std/assert";
import { app } from "./main.ts";

Deno.test("GET /expenses - zwraca pustą listę na początku lub tablicę", async () => {
  const res = await app.request("/expenses");
  assertEquals(res.status, 200);
  const body = await res.json();
  assertEquals(Array.isArray(body), true);
});

Deno.test("POST /expenses - tworzy nowy wydatek", async () => {
  const payload = {
    title: "Test Expense",
    amount: 100,
    category: "food"
  };

  const res = await app.request("/expenses", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  assertEquals(res.status, 201);
  const body = await res.json();
  assertEquals(body.message, "Expense created");
  assertEquals(typeof body.id, "string");
});

Deno.test("POST /expenses - odrzuca błędną kategorię", async () => {
  const payload = {
    title: "Wrong Category",
    amount: 50,
    category: "luxury" // kategoria poza listą
  };

  const res = await app.request("/expenses", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  assertEquals(res.status, 400);
  const body = await res.json();
  assertEquals(body.error.includes("Incorrect category"), true);
});

Deno.test("GET /summary - sprawdza czy licznik działa", async () => {
  const res = await app.request("/summary");
  assertEquals(res.status, 200);
  const body = await res.json();
  assertEquals(typeof body.totalAmount, "number");
  assertEquals(typeof body.count, "number");
});