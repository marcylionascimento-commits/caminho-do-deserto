# Caminho do Deserto

Protótipo jogável de ação e plataforma 2D no deserto do Egito ao pôr do sol, com núcleo de simulação em **Blood** (compilado para **WebAssembly**), renderização vetorial em **HTML5 Canvas 2D** e áudio procedural em **Web Audio API**.

## Controles
- **Mover:** `A` / `D` ou `←` / `→`
- **Pular:** `Espaço`, `W` ou `↑` (com *coyote time* e *jump buffer*)
- **Espada / Especial:** `J`, `Z` ou clique (toque rápido = golpe simples; segurar e soltar = **Corte da Unção**)
- **Atalhos:** `R` reinicia a fase · `M` alterna o som

## Build & Testes (Blood → WASM)
```sh
./scripts/build.sh
```

## Estrutura Modular
- `engine/` — Estado plano `@repr(C)`, combate (Armadura → Saúde, Stamina, Água, Corte da Unção), mundo (Altares de cura única e Portal de Vitória), física de plataforma com `WeaponSpec` extensível para a futura baleadeira, IA dos Filisteus e suíte TDD/propriedades.
- `web/` — Camada web estática (sem bundler, compatível com Vercel e previews offline/iframe).
