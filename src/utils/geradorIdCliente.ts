import type { Cliente } from "../types/banking";

const PREFIXO_ID_CLIENTE = "CLI-";
const DIGITOS_MINIMOS_ID = 3;
const REGEX_ID_PADRAO = /^CLI-(\d+)$/;

// Calcula o próximo identificador sequencial no padrão CLI-XXX a partir do maior número válido existente
export function gerarProximoIdCliente(
    clientes: readonly Pick<Cliente, "id">[],
): string {
    let maiorNumero = 0;

    for (const cliente of clientes) {
        const match = REGEX_ID_PADRAO.exec(cliente.id.trim());
        const grupoNumerico = match?.[1];

        if (!grupoNumerico) {
            continue;
        }

        const numero = Number.parseInt(grupoNumerico, 10);
        if (Number.isSafeInteger(numero) && numero > maiorNumero) {
            maiorNumero = numero;
        }
    }

    const proximoNumero = maiorNumero + 1;
    const sufixoFormatado = String(proximoNumero).padStart(
        DIGITOS_MINIMOS_ID,
        "0",
    );

    return `${PREFIXO_ID_CLIENTE}${sufixoFormatado}`;
}
