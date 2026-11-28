import { describe, expect, it } from "vitest";
import { gerarProximoIdCliente } from "../geradorIdCliente";

describe("gerarProximoIdCliente", () => {
    it("retorna CLI-001 quando a lista de clientes está vazia", () => {
        expect(gerarProximoIdCliente([])).toBe("CLI-001");
    });

    it("calcula o próximo sequencial a partir do maior número entre planilha e cadastrados, preservando zeros à esquerda", () => {
        const clientes = [
            { id: "CLI-006" },
            { id: "CLI-001" },
            { id: "CLI-005" },
        ];

        expect(gerarProximoIdCliente(clientes)).toBe("CLI-007");
        expect(gerarProximoIdCliente([{ id: "CLI-099" }])).toBe("CLI-100");
        expect(gerarProximoIdCliente([{ id: "CLI-999" }])).toBe("CLI-1000");
    });

    it("ignora identificadores fora do padrão CLI-N ao determinar o próximo número", () => {
        const comIdForaDoPadrao = [
            { id: "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d" },
            { id: "USR-999" },
            { id: "CLI-abc" },
            { id: "CLI-004" },
        ];

        const somenteForaDoPadrao = [{ id: "UUID-123" }, { id: "CLIENTE-50" }];

        expect(gerarProximoIdCliente(comIdForaDoPadrao)).toBe("CLI-005");
        expect(gerarProximoIdCliente(somenteForaDoPadrao)).toBe("CLI-001");
    });
});
