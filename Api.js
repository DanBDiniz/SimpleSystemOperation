import express from "express";
import { PrismaClient } from "@prisma/client";

const app = express();
const prisma = new PrismaClient();
const PORT = 3000;

app.use(express.json());

app.get("/clientes", async (req, res) => {
  try {
    const clients = await prisma.client.findMany();
    return res.json(clients);
  } catch (error) {
    console.error("ERRO NO SERVIDOR:", error);
    return res.json({ erro: error.message });
  }
});

app.post("/clientes", async (req, res) => {
  try {
    const { name, cpf } = req.body;

    const newClient = await prisma.client.create({
      data: {
        name: name,
        cpf: cpf,
      },
    });

    console.log("Cliente salvo com ID:", newClient.id);
    return res.json(newClient);
  } catch (error) {
    console.error("ERRO NO SERVIDOR:", error);
    return res.json({ erro: error.message });
  }
});

app.get("/clientes/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const client = await prisma.client.findUnique({
      where: {
        id: id,
      },
      include: {
        transactions: true,
      },
    });
    if (!client) {
      return res.json({ erro: "Cliente não encontrado" });
    }

    return res.json(client);
  } catch (error) {
    console.error("ERRO NO SERVIDOR:", error);
    return res.json({ erro: error.message });
  }
});

app.put("/clientes/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { name, cpf } = req.body;

    const clientAtual = await prisma.client.findUnique({ where: { id } });
    if (!clientAtual) {
      return res.json({ erro: "Cliente não encontrado" });
    }
    if (clientAtual.status == "DELETADO") {
      return res.json({ erro: "Cliente deletado" });
    }

    const newBalance = await prisma.transaction.aggregate({
      where: {
        clientId: id,
      },
      _sum: {
        value: true,
      },
    });

    const finalBalance = newBalance._sum.value || 0;

    const client = await prisma.client.update({
      where: {
        id: id,
      },
      data: {
        name: name,
        cpf: cpf,
        saldo: finalBalance,
      },
    });
    console.log("Cliente atualizado com sucesso");
    return res.json(client);
  } catch (error) {
    console.error("ERRO NO SERVIDOR:", error);
    return res.json({ erro: error.message });
  }
});

app.delete("/clientes/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const client = await prisma.client.update({
      where: {
        id: id,
      },
      data: {
        status: "DELETADO",
      },
    });
    return res.json(client);
  } catch (error) {
    console.error("ERRO NO SERVIDOR:", error);
    return res.json({ erro: error.message });
  }
});

app.post("/transacoes", async (req, res) => {
  try {
    const { value, clientId } = req.body;
    const client = await prisma.client.findUnique({
      where: {
        id: clientId,
      },
    });

    if (!client) {
      return res.json({ erro: "Cliente não encontrado" });
    }
    if (client.status !== "ATIVO") {
      return res.json({ erro: "Cliente deletado." });
    }

    const [newTransaction, clientUpdated] = await prisma.$transaction([
      prisma.transaction.create({
        data: {
          value: value,
          clientId: clientId,
        },
      }),

      prisma.client.update({
        where: {
          id: clientId,
        },
        data: {
          saldo: {
            increment: value,
          },
        },
      }),
    ]);

    console.log("Sucesso! Novo saldo:", clientUpdated.saldo);
    return res.json({
      transaction: newTransaction,
      newBalance: clientUpdated.saldo,
    });
  } catch (error) {
    console.error("ERRO NO SERVIDOR:", error);
    return res.json({ erro: error.message });
  }
});

app.listen(PORT, () => console.log(`O servidor está rodando na porta ${PORT}`));
