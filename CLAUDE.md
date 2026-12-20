# Finanças MV — manual do projeto

App pessoal de controle financeiro do Márcio. Também registra os gastos da Raíssa
feitos nos cartões do Márcio (ela não usa o app para as finanças dela). É um app web
de **um arquivo só** (`index.html`), instalável no celular (PWA), com os dados
sincronizados numa "nuvem" feita com Google Apps Script + Google Drive.

> Escreva para o usuário sempre em **português do Brasil**, em linguagem simples
> (ele não é programador). Explique o que mudou na prática, não o código.

---

## Onde fica cada parte do sistema

| O quê | Onde |
|---|---|
| Código e histórico de mudanças | GitHub: `marciovsc/planejamento-mv` (aba **Pull requests → Closed** mostra tudo o que foi feito) |
| Nuvem (código que salva os dados) | script.google.com, projeto **"Finanças MV — Nuvem"** (antes chamado "Projeto sem título"). Cópia de referência do código: `nuvem/protecao-apps-script.gs` |
| Dados | Google Drive, arquivo `planejamento-mv-dados.json` |
| Chave da nuvem | Apps Script → ⚙️ Configurações do projeto → Propriedades do script → `CHAVE_MV`. Guardar também num gerenciador de senhas. **Nunca** colocar a chave no código nem no repositório |
| App publicado | O link que o Márcio abre no celular (publicado a partir da `main`) |

---

## Regras de trabalho (combinadas com o Márcio)

1. **Nunca enviar direto para a `main`.** A `main` é o app que ele e a Raíssa usam todo dia.
2. Trabalhar no branch de trabalho da sessão, gravar (commit) e abrir um **pull request**
   para a `main`. O Márcio revisa e clica em **Merge** ele mesmo.
3. Depois do merge, recomeçar o branch de trabalho a partir da `main` atualizada.
4. **Testar antes de abrir o PR**: abrir o `index.html` no Playwright (Chromium já instalado),
   em tela de celular (390×844), passando pelas abas afetadas, e checar erros de JavaScript.
   - Bloquear `script.google.com` nos testes (ou simular a nuvem) para **nunca** gravar nos dados reais.
   - O CDN pode estar bloqueado: servir o Chart.js a partir de `index_files/chart.umd.min.js.download`.
5. Mostrar prints (antes/depois) quando a mudança for visual.
6. Mudanças que mexem com dados ou com a nuvem: explicar o risco e pedir confirmação antes.
7. Arquivos temporários (prints, scripts de teste) **não** vão para o repositório.

---

## Arquivos

| Arquivo | Para quê |
|---|---|
| `index.html` | O app inteiro: HTML, CSS (no `<style>`) e JavaScript (no `<script>` final) |
| `relatorio-mv.html` | Relatório para imprimir/compartilhar; lê os mesmos dados da nuvem. Filtros: mês, pessoa e **cartão** (Todos/Nubank/C6, `setBanco()`/`filtrarBanco()`, com fixos cobrados no cartão pela mesma regra de `bancoDoCartao`) |
| `manifest.webmanifest`, `sw.js`, `icons/` | App instalável (PWA) e funcionamento offline |
| `nuvem/protecao-apps-script.gs` | Cópia do código implantado no Google Apps Script |
| `nuvem/backup-semanal.gs` | Backup semanal (arquivo à parte no mesmo Apps Script): todo domingo ~23h copia os dados para `Backup Relatório Financeiro/AAAA-MM (Mês)/Backup DD-MM-AAAA a DD-MM-AAAA.json`; ligado com `instalarBackupSemanal()` |
| `index_files/` | Cópia local do Chart.js (usada só nos testes) |
| `limpar_html.py` | Script antigo de limpeza de quando o HTML era salvo pelo navegador; hoje praticamente não é mais necessário |

---

## Como os dados funcionam

- Estado global `G` (salvo no `localStorage` com a chave `gastos_mv` e na nuvem):
  - `G.months[]`: um objeto por mês, com nome no formato `"Novembro 2026"`
  - `G.current`: índice do mês aberto no app
  - `G.cartoes[]`: cartões físicos `{banco:'nu'|'c6', digitos:'1234'}`
- Cada mês tem listas de lançamentos:
  - `mnu` / `mc6`: Márcio no Nubank / C6
  - `rnu` / `rc6`: Raíssa no Nubank / C6
  - `fix`: fixos do Márcio (podem ter `cartao`, `venc`, `pago`)
  - `entradas`: entradas do Márcio (salário com `recorrente:true`)
  - `conf`: marcações da aba Conferir (`'ok'` / `'div'`), sincronizadas na nuvem
- Item: `{desc, val, data:'dd/mm', cat, cartao, recorrente}`. Parcelas ficam na descrição: `"Loja 3-10"` = parcela 3 de 10.
- Ao lançar/editar: **parcelas** vão para os meses seguintes que já existem (`propagarParcelas`) e **recorrentes** também (`propagarRecorrente`, sem duplicar). Editar um recorrente leva nome, valor, categoria, cartão e data (mesmo dia, no mês de cada destino) para os meses seguintes (`propagarRecorrenteEdicao`); desmarcar "recorrente" ou excluir pergunta se remove dos meses seguintes (excluir uma **parcela** também pergunta e apaga as parcelas seguintes, marcando em `_deletados` para o `repararParcelas()` não recriar). Fixos se comportam como recorrentes (todo fixo se repete; o `pago` de cada mês é mantido) e entradas recorrentes também. Toda propagação mostra `avisoPropagacao()` (aviso grande, separado do aviso da nuvem); se não há meses seguintes, avisa que será levado ao criar o próximo mês. Parcelas mantêm a data da compra original. Meses anteriores nunca são alterados. Ao criar um mês novo, `criarMesInteligente()` leva recorrentes, parcelas e fixos do mês anterior.
- **Estornos**: lançamento com valor **negativo** e `estorno:true` na mesma lista (`mnu`/`mc6`/`rnu`/`rc6`), abatendo do total do mês (`ehEstorno()`; `fmt()` mostra "−R$"). Três jeitos de lançar: Novo lançamento → "↩️ Estorno" (`setTipoLanc('estorno')`, sem parcelas/recorrência/divisão); ✏️ Editar uma compra → "↩️ Estornar" (`estornarItem()`, valor total ou parcial, data de hoje, mesma categoria/cartão; se a compra for parcelada pergunta se cancela as parcelas seguintes: remove as cópias e marca `_semProximas` para `criarMesInteligente()`/`repararParcelas()` não recriarem); e na conferência, "➕ Lançar estorno" (`impAdicionarEstorno()`). Na conferência, créditos da fatura que não são pagamento (`ehCreditoEstorno()`) abatem do total "Fatura" e casam pelo valor com os estornos do app (`res.estOk`); os que faltam ficam em Faltam (`res.estFalta`). Pagamentos continuam fora.
- **Compras divididas**: dois lançamentos no mesmo banco (`mnu`+`rnu` ou `mc6`+`rc6`) ligados pelo mesmo `_div`. Editar um atualiza o outro (nome, data, categoria, cartão, recorrente; valor só com confirmação, na mesma proporção) e propaga para os meses seguintes (`parceiroDivisao()`, `propagarItemEditado()`). Lançamentos antigos sem `_div` são reconhecidos pelo mesmo nome, com confirmação, e passam a ficar ligados. Excluir uma parte pergunta se apaga também a outra (e, se for o caso, dos meses seguintes).
- **Mês de lançamento:** as compras de "Novembro" entram na fatura que **vence no mês seguinte**.
- Vencimentos: Nubank dia 9; C6 dia 5 até a fatura de Nov/2026 e **dia 15 a partir da fatura de Dez/2026**
  (`diaVencimento()`). Fechamento estimado em 7 dias antes do vencimento (`FECHA_ANTES`), passando para o próximo dia útil se cair em fim de semana ou feriado. Feriados municipais da cidade do Márcio ficam em `FERIADOS_LOCAIS` (hoje: 08/12). Confirmado: fatura C6 de Dez/2026 fecha 09/12 e vence 15/12.
- Formas de pagamento sem cartão físico (`FORMAS_VIRTUAIS`), sempre disponíveis:
  - `PIX_CREDITO` → Nubank (só existe no Nubank)
  - `BOLETO_CREDITO` → Nubank (código antigo, mantido)
  - `BOLETO_CREDITO_C6` → C6
  - `NUPAY` → Nubank (pagamento online NuPay, cobrado na fatura do Nubank)
  - Use `bancoDoCartao(cod)` para saber o banco de qualquer lançamento ou fixo. `null` = fora do cartão.
- Painel: **Gastos = Nubank MV + C6 MV + Fixos fora do cartão** (os fixos cobrados no cartão já estão dentro dos quadros dos bancos).

## Open Finance (conector Belvo, no Claude)

- Nubank e C6 estão conectados no Belvo (panorama.belvo.com). O Claude lê faturas e compras pelo conector e gera um CSV no formato do Nubank (`date,title,amount,card`) ou do C6 para o Márcio importar em **Importar fatura**. O app em si não acessa o banco.
- Cada compra traz o final do cartão, a parcela (`installment_identifier`/`number_of_installments`), a fatura prevista (`bill_forecast_date`) e se foi via NuPay. As parcelas futuras também aparecem: filtrar pela fatura desejada.
- O arquivo gerado só traz as compras do período (as parcelas antigas exigiriam centenas de registros). Na conferência, arquivo Nubank com coluna `card` = parcial: lançamentos do app com parcela 2 em diante que não casaram vão para "📦 Parcelas de compras anteriores" (filtro `ant`), fora do total "No app" e da diferença, com a "fatura completa estimada" (fatura + anteriores) para comparar com o app do banco. O mesmo vale para qualquer arquivo com `OpenFinance` no nome (ex.: `Fatura_2027-01-15_OpenFinance.csv`, do C6 gerado pelo Claude no formato do C6, sem nome no cartão e com estornos como valor negativo). No C6 o Belvo só lista a 1ª parcela de cada compra e marca a fatura aberta sem `bill_name`.
- Atualizar (`refresh_connection`) gasta uma cota mensal do banco: usar só quando precisar.
- **O Open Finance pode não trazer tudo.** Caso confirmado: "Pix no Crédito - José Alexandre… 1/6" (R$ 124,99, 11/12/2026)
  aparece no app do Nubank mas nunca veio pelo Belvo, enquanto outros lançamentos do mesmo dia vieram. Outros Pix parcelados
  vieram normalmente, então a falha é pontual. Consequências:
  - Lançamento do app (sobretudo Pix no crédito parcelado) que não aparece no arquivo gerado pelo Open Finance **não** deve ser
    apagado sem o Márcio conferir no app do Nubank.
  - Se a fatura completa estimada não bater com o valor do app do banco, a diferença pode ser um lançamento que o Open Finance
    não enviou, não só compras posteriores à última atualização.
  - Para fechar a fatura de vez, a fonte mais confiável é o CSV oficial do Nubank (Fatura → botão de compartilhar) ou a fatura
    já fechada; o Open Finance serve para conferências rápidas no meio do mês.

## Nuvem

- `CLOUD_URL` (Apps Script) com `GET` para ler e `POST` (texto JSON) para gravar.
- Toda chamada envia `?key=` com a chave salva no aparelho (`localStorage` `mv_chave_nuvem`).
- Sem chave válida a nuvem responde `{"erro":"nao_autorizado"}` e o app pede a chave, **sem sobrescrever nada**.
- A nuvem recusa gravar dados vazios ou sem meses (trava contra apagão).
- Para alterar o Apps Script: editar, salvar e **Implantar → Gerenciar implantações → editar → Nova versão**.
  Nunca "Nova implantação" (muda o link e o app perde a conexão).

## Funções principais (para orientar mudanças)

- Abas: `goTab(id)` / `renderTab(id)`. Abas do menu "Mais" em `MORE_TABS`.
- Painel: `renderPainel()`; gráfico "Próximos meses": `calcProjecao()`, `htmlProjecao()`, `drawProjecao()`
  (começa no **mês atual do calendário**; meses existentes usam dados reais, os demais são estimados).
- Busca global: `renderBusca()`, `buscaResultados()`.
- Importar fatura do **C6 e do Nubank** (aba `importar`, botão na Conferir). Nubank: `processarNubankCSV()` lê `date,title,amount`
  (data AAAA-MM-DD, valor "1.234,56" entre aspas, parcela no fim do título, "Pix no Crédito - "/"Boleto no Crédito - " no começo → `cartao` PIX_CREDITO/BOLETO_CREDITO);
  arquivo `Nubank_AAAA-MM-DD.csv` = vencimento; o CSV oficial não traz cartão nem nome (pessoa sugerida: Márcio), mas aceita uma 4ª coluna opcional `card` com o final do cartão (arquivo gerado a partir do **Open Finance/Belvo**), e aí a pessoa vem de `FINAL_PESSOA_PADRAO.nu` (6239 → Márcio, 4133 → Raíssa); Pix/boleto no crédito e NuPay sempre sugerem Márcio (o banco os registra no cartão 4133). Casa com `mnu`, `rnu` e fixos do Nubank (`impKeys()`).
  C6: `impArquivo()` lê o `.csv` ou o `.zip` com senha do e-mail
  (ZipCrypto + `DecompressionStream`, tudo no aparelho, senha nunca salva); `processarFaturaCSV()` lê as colunas do C6
  (`Data de Compra;Nome no Cartão;Final do Cartão;Categoria;Descrição;Parcela;…;Valor (em R$)`, valor com ponto);
  nome do arquivo `Fatura_AAAA-MM-DD.csv` = vencimento, logo lançamentos do mês anterior. `calcularImportacao()` casa cada
  compra com `mc6`, `rc6` e fixos do C6, inclusive **compras divididas** (uma linha da fatura = Márcio + Raíssa somados).
  O cartão usado não decide quem pagou; para lançamentos novos a pessoa sugerida vem do nome no cartão e de
  `FINAL_PESSOA_PADRAO.c6` (1507 → Márcio, 8861 → Raíssa), e dá para trocar ou dividir na lista. Valores negativos
  (pagamentos/estornos) não entram; **compra + estorno do mesmo valor** se anulam e vão para "↩️ Estornadas" (fora do total); se houver
  lançamento sobrando no app com esse valor, aparece ao lado com "Remover do app". Nada é gravado até tocar em "Marcar conferência" ou "Adicionar selecionados".
- Conferência **lado a lado** (resultado do Importar fatura, `renderImportar()`): cada linha mostra fatura × app, com filtros
  (Pendências, Diferenças, Faltam, Só no app, Batem) e totais Fatura × No app × Diferença. Ações na própria linha:
  `impUsarValor()` (dividida mantém a proporção), `impCorrigirParcela()` (renumera também os meses seguintes, cria/remove a
  última parcela se preciso), `impSalvarEdicao()`, `impAdicionarUm()`, `impRemover()` (usa `delItem`), `impManter()`.
  "🔗 Já está no app" (`impVincular()`) liga uma compra a um lançamento com outro nome (inclusive um já casado só pelo valor) e "🙈 Ignorar" (`impIgnorar()`) tira da lista; as escolhas ficam no mês (`impVinc`, `impIgnorar`, chave `impChaveLinha()`) e valem ao reimportar; ao ligar com valor diferente o app oferece ajustar para o valor da fatura (senão fica em Diferenças); a lista de escolha inclui lançamentos do mês anterior/seguinte, que podem ser trazidos para o mês da fatura. A lista permite marcar várias partes (`impToggleSel()`, `impVincularSel()`; marcar uma parte de compra dividida marca a outra), `impVinc` guarda uma chave ou uma lista de chaves, e ligação antiga de uma parte só se completa com a outra parte quando a soma fecha. Compras repetidas na fatura (mesma data/nome/valor) ganham `#n` na chave. Diferença de valor aceita para casar automaticamente: `impTolerancia()` (30% do valor, mín. R$ 1). "❌ Não é a mesma compra" (`impNaoEMesma()`) guarda o par recusado em `impNaoE` e ele não é mais casado. "Manter" fica lembrado no mês (`impManter`). Quando a Diferença não é zero, o quadro "Por que a diferença?" separa mantidos, centavos, diferenças, faltam, só no app e estornos; filtro "📌 Mantidos" com "Voltar para pendências" (`impDesmanter()`). "🏢 É de outra conta" (`impForaCartao()`) leva o lançamento (e parcelas seguintes) para Fixos fora do cartão. A fatura importada fica salva em `G.faturasImportadas` (até 6, vai para a nuvem; `impSalvarSessao()`, `impContinuar()`, `impApagarSessao()`), com mês e escolhas de pessoa/divisão, para continuar depois de atualizar o app ou em outro aparelho (a senha do .zip nunca é salva). Todas rodam com o mês da fatura como mês aberto (`impComMes()`) e usam `aplicarEdicao()`, a mesma lógica da edição normal
  (`saveEdit()` só lê a tela e chama `aplicarEdicao()`).
- Simulador "Posso comprar?": `simular()`, `renderCompra()`.
- Conferir: `renderConferencia()`, `loadConf()` / `saveConf()`.
- Tema claro/escuro: variáveis em `:root` e `:root[data-theme="light"]`; `aplicarTema()`, `setTema()`;
  preferência em `localStorage` `mv_tema` (`auto` | `light` | `dark`). Cartões coloridos usam a regra de
  "ilha" (`.hero`, `.fatura-card`, `[style*="--island"]`) para manter texto claro nos dois temas.
  Em código novo, use as variáveis de cor (`var(--text)`, `var(--surface)`…), nunca cores escuras fixas.
- Gráficos (Chart.js): ler cores com `cssVar('--...')` na hora de desenhar. Paleta das séries validada para
  contraste e daltonismo: fixos `#3987e5`, recorrentes `#d95926`, parcelas `#9085e9`, avulsos `#199e70`.
- Salvar: `save()` grava no aparelho e agenda o envio para a nuvem (1 s depois).
