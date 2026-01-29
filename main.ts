import { Hono } from "jsr:@hono/hono";


export const app = new Hono();
const db = await Deno.openKv();


app.get("/expenses", async (c) => {
  const dbExpenses = db.list({ prefix: ["expenses"] });
  const expenses = [];
  for await (const expense of dbExpenses) {
    expenses.push(expense.value);
  }
  return c.json(expenses);
});

app.get("/expenses/:id", async (c) => {
  const id = c.req.param("id");
  const expense = await db.get(["expenses", id]);

  if (!expense.value) { 
    return c.json({ error: "Expense not found" }, 404);
  }
  return c.json(expense.value);
});

app.post("/expenses", async (c) => {
  try {
    const body = await c.req.json();
    const { title, amount, category } = body;
    const allowedCategories = ["food", "transport", "entertainment", "bills", "other"];

    if (!title || amount === undefined || !category) {
      return c.json({ error: "Missing required fields: title, amount, and category are required" }, 400);
    }

    const allowedCategory = category.toLowerCase().trim();
    if (!allowedCategories.includes(allowedCategory)) {
      return c.json({ 
        error: `Incorrect category. Choose one from: ${allowedCategories.join(", ")}` 
      }, 400);
    }

    const lastIdResult = await db.get(["counters", "expenses"]);
    const currentId = (lastIdResult.value as number) || 0;
    const nextId = currentId + 1;
    const id = nextId.toString();

    const createdAt = new Date().toISOString();

    await db.set(["expenses", id], {
      id,
      title,
      amount: Number(amount),
      category: allowedCategory,
      date: createdAt,
    });

    await db.set(["counters", "expenses"], nextId);

    return c.json({ message: "Expense created", id, date: createdAt }, 201);

  } catch (error) {
    console.error("Error processing request:", error);
    return c.json({ error: "Invalid JSON or server error" }, 400);
  }
});

app.put("/expenses/:id", async (c) => {
  const id = c.req.param("id");
  
  const existing = await db.get(["expenses", id]);
  if (!existing.value) {
    return c.json({ error: "Expense not found" }, 404);
  }
  try {
    const body = await c.req.json();
    const { title, amount, category } = body;
    const allowedCategories = ["food", "transport", "entertainment", "bills", "other"];

    if (!title || amount === undefined || !category) {
      return c.json({ error: "Missing fields to update" }, 400);
    }

    if (!allowedCategories.includes(category.toLowerCase())) {
      return c.json({ error: "Invalid category" }, 400);
    }

    const updatedExpense = {
      ...existing.value as object,
      title,
      amount: Number(amount),
      category: category.toLowerCase().trim(),
    };

    await db.set(["expenses", id], updatedExpense);
    return c.json({ message: "Expense updated", expense: updatedExpense });
  } catch (error) {
    console.error("Error processing request:", error);
    return c.json({ error: "Invalid JSON or server error" }, 400);
  }
});

app.delete("/expenses/:id", async (c) => {
  const id = c.req.param("id");
  const existing = await db.get(["expenses", id]);
  if (!existing.value) {
    return c.json({ error: "Cannot delete. Expense not found" }, 404);
  }

  await db.delete(["expenses", id]);
  return c.json({ message: `Expense ${id} deleted successfully` });
});

app.delete("/danger/reset", async (c) => {
  const iter = db.list({ prefix: ["expenses"] });
  const promises = [];

  for await (const entry of iter) {
    promises.push(db.delete(entry.key));
  }

  await Promise.all(promises);
  await db.delete(["counters", "expenses"]);

  return c.json({ message: "All expenses deleted and counter reset" });
});

app.get("summary", async (c) => {
  const dbExpenses = db.list({ prefix: ["expenses"] });

  const summary = {
    totalAmount: 0,
    count: 0,
    byCategory: {
      food: 0,
      transport: 0,
      entertainment: 0,
      bills: 0,
      other: 0,
    } as Record<string, number>
  };

  for await (const entry of dbExpenses) {
    const expense = entry.value as { amount: number; category: string };
    summary.totalAmount += expense.amount;
    summary.count++;
    
    if (summary.byCategory[expense.category] !== undefined) {
      summary.byCategory[expense.category] += expense.amount;
    } else {
      summary.byCategory[expense.category] = expense.amount;
    }
  }
  return c.json(summary);
});

Deno.serve(app.fetch);