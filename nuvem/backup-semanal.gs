/**
 * BACKUP SEMANAL — Finanças MV
 *
 * Cole este código num arquivo NOVO do mesmo projeto do Apps Script
 * ("Finanças MV — Nuvem"): no editor, clique em "+" ao lado de "Arquivos" → Script → nome "backup".
 * Ele usa a constante FILENAME, que já existe no outro arquivo do projeto.
 *
 * Para ligar: escolha a função "instalarBackupSemanal" no topo do editor e clique em ▶ Executar
 * (uma vez só). O Google pede autorização na primeira vez. Ela já faz o primeiro backup.
 *
 * O que faz: todo domingo, perto das 23h, copia o arquivo de dados do app para
 *   Meu Drive / Backup Relatório Financeiro / AAAA-MM (Mês) / Backup DD-MM-AAAA a DD-MM-AAAA.json
 * (semana de segunda a domingo). Não mexe no arquivo original e não duplica a cópia da mesma semana.
 *
 * Não precisa "Implantar → Nova versão": o agendamento roda direto o código salvo.
 * Para desligar: Acionadores (ícone de relógio, na barra da esquerda) → apagar o de "backupSemanal".
 */
const PASTA_BACKUP = 'Backup Relatório Financeiro';
const MESES_BACKUP = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];

function backupSemanal() {
  const arquivos = DriveApp.getFilesByName(FILENAME);
  if (!arquivos.hasNext()) return;
  const original = arquivos.next();

  const tz = Session.getScriptTimeZone();
  const hoje = new Date();
  // semana de segunda a domingo que contém hoje
  const diaSemana = Number(Utilities.formatDate(hoje, tz, 'u')); // 1 = segunda ... 7 = domingo
  const inicio = new Date(hoje.getTime() - (diaSemana - 1) * 86400000);
  const fim = new Date(inicio.getTime() + 6 * 86400000);
  const f = d => Utilities.formatDate(d, tz, 'dd-MM-yyyy');

  const raiz = pastaPorNome_(PASTA_BACKUP, DriveApp.getRootFolder());
  const mes = Number(Utilities.formatDate(fim, tz, 'M'));
  const nomeMes = Utilities.formatDate(fim, tz, 'yyyy-MM') + ' (' + MESES_BACKUP[mes - 1] + ')';
  const pastaMes = pastaPorNome_(nomeMes, raiz);

  const nome = 'Backup ' + f(inicio) + ' a ' + f(fim) + '.json';
  if (pastaMes.getFilesByName(nome).hasNext()) return; // já existe o desta semana
  original.makeCopy(nome, pastaMes);
}

function pastaPorNome_(nome, pai) {
  const it = pai.getFoldersByName(nome);
  return it.hasNext() ? it.next() : pai.createFolder(nome);
}

// Rode uma vez para ligar o backup semanal (e já fazer o primeiro).
function instalarBackupSemanal() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'backupSemanal')
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('backupSemanal').timeBased()
    .onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(23).create();
  backupSemanal();
}
