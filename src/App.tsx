import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { LayoutPrincipal } from "./components/LayoutPrincipal";
import { DadosBancariosProvider } from "./context/DadosBancariosProvider";
import { ClientesPage } from "./pages/ClientesPage";

const NovoClientePage = lazy(() =>
    import("./pages/NovoClientePage").then((modulo) => ({
        default: modulo.NovoClientePage,
    })),
);

const ClienteDetalhePage = lazy(() =>
    import("./pages/ClienteDetalhePage").then((modulo) => ({
        default: modulo.ClienteDetalhePage,
    })),
);

const PaginaNaoEncontrada = lazy(() =>
    import("./pages/PaginaNaoEncontrada").then((modulo) => ({
        default: modulo.PaginaNaoEncontrada,
    })),
);

function CarregandoRota() {
    return (
        <section
            className="bg-white border rounded-3 p-3 p-md-4"
            aria-label="Carregando tela"
        >
            <div className="estado-painel" role="status" aria-live="polite">
                <p className="estado-painel__texto">Carregando tela...</p>
            </div>
        </section>
    );
}

function App() {
    return (
        <BrowserRouter>
            <DadosBancariosProvider>
                <LayoutPrincipal>
                    <Suspense fallback={<CarregandoRota />}>
                        <Routes>
                            <Route path="/" element={<ClientesPage />} />
                            <Route
                                path="/clientes/novo"
                                element={<NovoClientePage />}
                            />
                            <Route
                                path="/clientes/:id"
                                element={<ClienteDetalhePage />}
                            />
                            <Route path="*" element={<PaginaNaoEncontrada />} />
                        </Routes>
                    </Suspense>
                </LayoutPrincipal>
            </DadosBancariosProvider>
        </BrowserRouter>
    );
}

export default App;
