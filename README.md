# Sistema Web — Gestão de Clientes

Sistema web desenvolvido para o **Teste Prático — Estágio Banestes 2027**, com o objetivo de exibir informações de clientes, contas bancárias e agências de um banco fictício a partir de dados consumidos em tempo de execução, além de permitir o cadastro de novos clientes em memória.

🔗 **Aplicação publicada:** [sistema-web-teste-pratico.vercel.app](https://sistema-web-teste-pratico.vercel.app)

## Stack Principal

- **Core:** React 19, TypeScript (`strict: true` + `noUncheckedIndexedAccess`), Vite
- **UI e Roteamento:** Bootstrap 5 (`react-bootstrap`), CSS Custom Properties, React Router (`lazy` + `Suspense`)
- **Formulário e Dados:** React Hook Form, Zod, PapaParse (CSV)
- **Qualidade:** Vitest (8 suítes unitárias) e ESLint

---

## Atendimento aos Requisitos

| Req.         | Critério                              | Como foi implementado                                                                                                                                                                                                                                                                                                              |
| :----------- | :------------------------------------ | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1**        | Consumo via HTTP da URL fornecida     | `fetch()` em paralelo (`Promise.all`) das abas `clientes`, `contas` e `agencias` com parsing via PapaParse (`src/services/planilhaService.ts`).                                                                                                                                                                                    |
| **2**        | Listagem com dados essenciais         | Tabela semântica exibindo Nome, CPF/CNPJ formatado, E-mail, Agência, Estado Civil e ação de detalhes (`src/components/TabelaClientes.tsx`).                                                                                                                                                                                        |
| **3**        | Filtro / busca por nome e CPF/CNPJ    | Estado derivado imutável em `src/utils/filtrosClientes.ts`: ignora acentos/caixa no nome (`NFD`) e compara apenas dígitos no documento.                                                                                                                                                                                            |
| **4**        | Paginação (máx. 10 por página)        | Paginação client-side em blocos de 10 registros (`ITENS_POR_PAGINA = 10`) com reset automático para a página 1 ao filtrar (`src/pages/ClientesPage.tsx`).                                                                                                                                                                          |
| **5, 6 e 7** | Detalhes do cliente, contas e agência | Rota `/clientes/:id` com ficha cadastral completa (`<dl>`), cartão da agência (vínculo por `codigoAgencia`) e tabela de contas (vínculo por dígitos do CPF/CNPJ) (`src/pages/ClienteDetalhePage.tsx`).                                                                                                                             |
| **8**        | Cadastro em memória validado          | Formulário em `/clientes/novo` com **React Hook Form + Zod**, validação de CPF/CNPJ (Módulo 11 + unicidade), adaptação PF/PJ (RG `ISENTO` e Estado Civil `Não Possui` para CNPJ), máscara monetária BRL, endereço estruturado com municípios do IBGE e `id` sequencial (`CLI-XXX`) salvo em memória no topo da lista até o reload. |
| **9 e 10**   | Design, usabilidade e UX              | Tema institucional via sobrescrita de variáveis CSS do Bootstrap (`src/index.css`), estados explícitos de carregamento/erro/vazio, feedback pós-cadastro com link direto e desbloqueio progressivo do formulário após identificar CPF ou CNPJ.                                                                                     |
| **11 e 12**  | Código limpo e TypeScript estrito     | Separação por responsabilidades, funções puras testadas em `src/utils/__tests__/`, zero uso de `any` ou `as`, _Discriminated Unions_ (`EstadoRequisicao<T>`) e _Type Guards_.                                                                                                                                                      |
| **13**       | Responsividade                        | Grid responsivo do Bootstrap 5, barra de navegação colapsável (`Navbar`) e tabelas com rolagem horizontal em telas menores.                                                                                                                                                                                                        |
| **14**       | Acessibilidade (WCAG)                 | `lang="pt-BR"`, _skip link_, foco visível (`:focus-visible`), landmarks semânticos, `aria-live="polite"` para contagens/status, `aria-describedby` em erros de formulário e combobox de cidades navegável por teclado (`CampoCidadePesquisavel.tsx`).                                                                              |

---

## Rotas da Aplicação

Configurada como SPA com fallback de rotas em `vercel.json` (`/(.*) -> /index.html`). Telas secundárias usam _code splitting_ via `React.lazy`.

| Rota             | Página                | Responsabilidade                                                      |
| :--------------- | :-------------------- | :-------------------------------------------------------------------- |
| `/`              | `ClientesPage`        | Listagem paginada (10/pág), busca em tempo real e acesso aos detalhes |
| `/clientes/novo` | `NovoClientePage`     | Cadastro validado de clientes (PF/PJ) em memória                      |
| `/clientes/:id`  | `ClienteDetalhePage`  | Ficha cadastral completa, agência vinculada e contas bancárias        |
| `*`              | `PaginaNaoEncontrada` | Fallback 404 para rotas inexistentes                                  |

---

## Estrutura do Projeto

```text
public/dados/     # Base estática de municípios por UF (IBGE), carregada sob demanda
scripts/          # Script único de geração do JSON de municípios via API do IBGE
src/
├── components/   # LayoutPrincipal, TabelaClientes, CampoCidadePesquisavel, ErrorBoundary
├── config/       # URLs das abas CSV da planilha (sheets.ts)
├── context/      # DadosBancariosProvider (carga única acima das rotas + cadastro em sessão)
├── hooks/        # useDadosBancarios
├── pages/        # ClientesPage, ClienteDetalhePage, NovoClientePage, PaginaNaoEncontrada
├── services/     # planilhaService (CSV) e municipiosService (cache em memória + type guard)
├── types/        # Contratos de domínio (Cliente, Conta, Agencia, EstadoRequisicao)
└── utils/        # Normalizadores, schema Zod, validações (CPF/CNPJ/endereço), filtros, formatadores e __tests__/ (Vitest)
```

## Tratamento de Dados e Decisões Técnicas

Em vez de mascarar dados ausentes ou corrompidos com valores fictícios, a camada de normalização (`src/utils/normalizadores.ts`) preserva a integridade do domínio usando `undefined` ou `"Não Informado"`:

| Origem               | Anomalia / Cenário                                                           | Tratamento                                                                                                                                          |
| -------------------- | ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `clientes`           | 14 colunas vazias sem cabeçalho ao final das linhas CSV                      | Ignoradas via `Papa.parse` (`header: true`, `skipEmptyLines: "greedy"`).                                                                            |
| `dataNascimento`     | Datas ISO recuam 1 dia em UTC-3; datas impossíveis sofrem _rollover_         | Parse via regex para `Date` local com verificação real de calendário.                                                                               |
| `estadoCivil`        | Registro PJ (`CLI-004`) veio como `"Casado"`; células PF podem vir inválidas | CNPJ (14 dígitos) recebe `"Não Possui"`; PF inválido recebe `"Não Informado"`.                                                                      |
| `cpfCnpj` / `contas` | Vínculos e buscas podem misturar dígitos com pontuação (`.`, `-`, `/`)       | Armazenamento e cruzamento feitos apenas com dígitos; máscara aplicada só na UI.                                                                    |
| Valores numéricos    | Chegam como texto (`.` ou `,`) e podem vir vazios                            | Conversão validada com `Number.isFinite`; ausência vira `undefined` (nunca `0`).                                                                    |
| Municípios (IBGE)    | Evitar chamadas externas repetidas ao trocar de UF no cadastro               | JSON estático gerado via API de Localidades do IBGE (nov/2026) por `scripts/gerar-municipios-ibge.mjs` e carregado sob demanda com cache em sessão. |

---

## Versionamento

Fluxo baseado em **Git Flow simplificado**:

- `main`: produção (deploy automático na Vercel).
- `develop`: integração contínua.
- `feature/*`: entregas isoladas integradas via Pull Request com merge commit (`--no-ff`).

## Como Executar Localmente

```bash
npm install
npm run dev

```

Validação de testes, lint e build de produção:

```bash
npm test
npm run lint
npm run build

```
