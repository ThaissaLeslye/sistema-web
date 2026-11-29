import type { Cliente } from "../types/banking";

const COLADOR_PT_BR = new Intl.Collator("pt-BR", {
    sensitivity: "base",
});

export function normalizarTextoBusca(texto: string): string {
    return texto
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();
}

export function extrairDigitos(valor: string): string {
    return valor.replace(/\D/g, "");
}

export function ordenarClientesPorNome(
    clientes: readonly Cliente[],
): readonly Cliente[] {
    return [...clientes].sort((a, b) => {
        const comparacaoNome = COLADOR_PT_BR.compare(
            a.nome.trim(),
            b.nome.trim(),
        );

        if (comparacaoNome !== 0) {
            return comparacaoNome;
        }

        return COLADOR_PT_BR.compare(a.id, b.id);
    });
}

export function filtrarClientes(
    clientes: readonly Cliente[],
    termoBusca: string,
): readonly Cliente[] {
    const termoNormalizado = normalizarTextoBusca(termoBusca);

    if (termoNormalizado === "") {
        return clientes;
    }

    const termoDigitos = extrairDigitos(termoBusca);

    return clientes.filter((cliente) => {
        const nomeNormalizado = normalizarTextoBusca(cliente.nome);
        const correspondeNome = nomeNormalizado.includes(termoNormalizado);

        const documentoDigitos = extrairDigitos(cliente.cpfCnpj);
        const correspondeDocumento =
            termoDigitos.length > 0 && documentoDigitos.includes(termoDigitos);

        return correspondeNome || correspondeDocumento;
    });
}
