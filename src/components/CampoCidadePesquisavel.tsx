import { useState, type FocusEvent, type KeyboardEvent, type Ref } from "react";
import { Form } from "react-bootstrap";
import { normalizarTextoBusca } from "../utils/filtrosClientes";

const LIMITE_OPCOES_VISIVEIS = 50;

export interface CampoCidadePesquisavelProps {
    id: string;
    value: string;
    onChange: (valor: string) => void;
    onBlur: () => void;
    inputRef?: Ref<HTMLInputElement>;
    municipios: readonly string[];
    disabled: boolean;
    carregando: boolean;
    isInvalid: boolean;
    ariaDescribedBy?: string;
    placeholder: string;
}

// Filtra municípios ignorando acentos e maiúsculas, priorizando os que começam com o termo digitado
function filtrarMunicipios(
    municipios: readonly string[],
    termo: string,
): readonly string[] {
    const termoNormalizado = normalizarTextoBusca(termo);

    if (termoNormalizado.length === 0) {
        return municipios;
    }

    const comecaCom: string[] = [];
    const contem: string[] = [];

    for (const municipio of municipios) {
        const normalizado = normalizarTextoBusca(municipio);
        if (normalizado.startsWith(termoNormalizado)) {
            comecaCom.push(municipio);
        } else if (normalizado.includes(termoNormalizado)) {
            contem.push(municipio);
        }
    }

    return [...comecaCom, ...contem];
}

// Combobox acessível (WCAG) para busca e seleção por teclado/mouse em listas longas de municípios
export function CampoCidadePesquisavel({
    id,
    value,
    onChange,
    onBlur,
    inputRef,
    municipios,
    disabled,
    carregando,
    isInvalid,
    ariaDescribedBy,
    placeholder,
}: CampoCidadePesquisavelProps) {
    const [aberto, setAberto] = useState(false);
    const [indiceAtivo, setIndiceAtivo] = useState(-1);

    const idListbox = `${id}-lista`;
    const listaAberta = aberto && !disabled && !carregando;

    const municipiosFiltrados = filtrarMunicipios(municipios, value);
    const opcoesVisiveis = municipiosFiltrados.slice(0, LIMITE_OPCOES_VISIVEIS);
    const totalEncontrados = municipiosFiltrados.length;
    const indiceSeguro =
        indiceAtivo >= opcoesVisiveis.length ? -1 : indiceAtivo;

    const selecionarMunicipio = (municipio: string): void => {
        onChange(municipio);
        setAberto(false);
        setIndiceAtivo(-1);
    };

    const handleBlurContainer = (evento: FocusEvent<HTMLDivElement>): void => {
        if (!evento.currentTarget.contains(evento.relatedTarget)) {
            setAberto(false);
            setIndiceAtivo(-1);
            onBlur();
        }
    };

    const handleKeyDown = (evento: KeyboardEvent<HTMLInputElement>): void => {
        if (disabled || carregando) {
            return;
        }

        if (evento.key === "ArrowDown") {
            evento.preventDefault();
            if (!listaAberta) {
                setAberto(true);
                setIndiceAtivo(opcoesVisiveis.length > 0 ? 0 : -1);
                return;
            }
            if (opcoesVisiveis.length > 0) {
                setIndiceAtivo((atual) =>
                    atual + 1 >= opcoesVisiveis.length ? 0 : atual + 1,
                );
            }
            return;
        }

        if (evento.key === "ArrowUp") {
            evento.preventDefault();
            if (!listaAberta) {
                setAberto(true);
                setIndiceAtivo(opcoesVisiveis.length - 1);
                return;
            }
            if (opcoesVisiveis.length > 0) {
                setIndiceAtivo((atual) =>
                    atual <= 0 ? opcoesVisiveis.length - 1 : atual - 1,
                );
            }
            return;
        }

        if (evento.key === "Enter" && listaAberta && indiceSeguro >= 0) {
            const opcaoDestacada = opcoesVisiveis[indiceSeguro];
            if (opcaoDestacada !== undefined) {
                evento.preventDefault();
                selecionarMunicipio(opcaoDestacada);
            }
            return;
        }

        if (evento.key === "Escape" && listaAberta) {
            evento.preventDefault();
            setAberto(false);
            setIndiceAtivo(-1);
        }
    };

    return (
        <div className="position-relative" onBlur={handleBlurContainer}>
            <Form.Control
                ref={inputRef}
                id={id}
                type="text"
                role="combobox"
                autoComplete="off"
                value={value}
                disabled={disabled}
                placeholder={placeholder}
                required
                isInvalid={isInvalid}
                aria-invalid={isInvalid}
                aria-autocomplete="list"
                aria-expanded={listaAberta}
                aria-controls={listaAberta ? idListbox : undefined}
                aria-activedescendant={
                    listaAberta && indiceSeguro >= 0
                        ? `${id}-opcao-${indiceSeguro}`
                        : undefined
                }
                aria-describedby={ariaDescribedBy}
                onFocus={() => {
                    if (!disabled && !carregando) {
                        setAberto(true);
                    }
                }}
                onChange={(evento) => {
                    onChange(evento.target.value);
                    setAberto(true);
                    setIndiceAtivo(-1);
                }}
                onKeyDown={handleKeyDown}
            />

            {listaAberta && (
                <ul
                    id={idListbox}
                    role="listbox"
                    aria-label="Municípios disponíveis"
                    className="list-unstyled bg-white border rounded-2 shadow-sm position-absolute start-0 end-0 mt-1 mb-0 py-1"
                    style={{
                        zIndex: 20,
                        maxHeight: "14rem",
                        overflowY: "auto",
                    }}
                >
                    {opcoesVisiveis.length === 0 ? (
                        <li
                            className="px-3 py-2 small text-secondary"
                            role="status"
                        >
                            Nenhum município encontrado para esta busca.
                        </li>
                    ) : (
                        <>
                            {opcoesVisiveis.map((municipio, indice) => {
                                const ativo = indice === indiceSeguro;
                                const selecionado =
                                    normalizarTextoBusca(municipio) ===
                                    normalizarTextoBusca(value);

                                return (
                                    <li
                                        key={municipio}
                                        id={`${id}-opcao-${indice}`}
                                        role="option"
                                        aria-selected={selecionado}
                                        className="px-3 py-2 small"
                                        style={{
                                            cursor: "pointer",
                                            backgroundColor: ativo
                                                ? "var(--cor-primaria)"
                                                : undefined,
                                            color: ativo
                                                ? "var(--cor-superficie)"
                                                : "var(--cor-texto-secundario)",
                                            fontWeight: selecionado
                                                ? 600
                                                : undefined,
                                        }}
                                        onMouseEnter={() =>
                                            setIndiceAtivo(indice)
                                        }
                                        onMouseDown={(evento) =>
                                            evento.preventDefault()
                                        }
                                        onClick={() =>
                                            selecionarMunicipio(municipio)
                                        }
                                    >
                                        {municipio}
                                    </li>
                                );
                            })}

                            {totalEncontrados > LIMITE_OPCOES_VISIVEIS && (
                                <li className="px-3 py-1 small text-secondary border-top mt-1">
                                    Mostrando {LIMITE_OPCOES_VISIVEIS} de{" "}
                                    {totalEncontrados} municípios. Digite para
                                    refinar.
                                </li>
                            )}
                        </>
                    )}
                </ul>
            )}
        </div>
    );
}
