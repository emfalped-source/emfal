# EMFAL — Super App

Um ícone e um login para os apps da Escola Municipal Francisca Alves (EMFAL).

- Entra uma vez com o usuário e a senha do Corretor EMFAL e já fica conectado em todos os módulos: Corretor, Prova Online, Relatórios, Currículo em Ação, Ocorrências e Caderno de Notas.
- Servidor único: Corretor, Prova Online, Ocorrências, Relatórios e Currículo em Ação respondem pelo mesmo Apps Script (o do Corretor). Ocorrências, Relatórios e Currículo ficam no arquivo `EMFAL.gs` desse projeto, cada um isolado (funções chamadas como `oc.`, `rel.` e `cur.`). Os dados continuam nas mesmas planilhas, no Google Drive.
- Fica conectado: a sessão vale 365 dias. Na entrada, "Manter conectado neste aparelho" vem marcado; desmarcado (tablet ou computador da escola), a conta sai sozinha depois de 12 horas.
- As telas de cada módulo ainda são as de cada app, abertas dentro do super app.
- Ocorrências: todos os professores, em qualquer turma. Os demais módulos seguem as permissões de cada app (professor vê só as suas turmas; coordenação vê tudo).
- "Sou estudante: fazer prova" abre a tela do aluno da Prova Online, sem login de professor.
- Instalável no celular (PWA): no Chrome, menu ⋮ › Instalar app / Adicionar à tela inicial.

## Caderno de Notas

Pasta `caderno/`. O professor cadastra as atividades do trimestre (nome, tipo, data, valor) e lança a nota de cada estudante. O caderno soma, arredonda só o total final e mostra quem está abaixo da média.

- Funciona sem internet: as notas ficam guardadas no aparelho e sobem sozinhas para o servidor quando a rede volta (aviso no topo da tela).
- "Trazer do Corretor": as notas de uma prova corrigida no Corretor viram uma atividade do caderno, sem digitar de novo.
- "Enviar ao SGE": gera um código de 6 letras (vale 6 horas). No computador, o favorito "Preencher SGE" (`caderno/sge.html` ensina a instalar) busca os totais pelo código e preenche a tela do SGE, casando cada estudante pelo nome. Ele não salva: o professor confere e salva no SGE.
- Coordenação: vê o caderno de qualquer professor (só leitura) e define as regras na aba Regras (pontos de cada trimestre, média e arredondamento do total).
- Servidor próprio: `caderno/servidor/Caderno.gs`, num projeto Apps Script separado. Ele confere o login no servidor do Corretor e grava na planilha "Caderno de Notas EMFAL". O endereço do servidor fica em `caderno/config.js`.
- Aberto a todos os professores desde 15/12/2026. Cada professor só vê e só altera o próprio caderno (o servidor só devolve e só grava as atividades do próprio usuário); a coordenação vê o caderno de todos.

## Operação SAEB

Pasta `saeb/`. Treino para o Saeb 2027, para os estudantes do 5º e do 9º ano. Abre direto, sem login: https://emfalped-source.github.io/emfal/saeb/

- Treino por tema, nível elevado, simulado com tempo e caderno de erros.
- `questoes.js`: Língua Portuguesa, dos simulados extras. `questoes-elevado.js`: Língua Portuguesa, nível elevado. `geradores.js`: modelos de Matemática, que mudam os números a cada questão.
- Os dados ficam só no aparelho do estudante. O professor junta os resultados pelos códigos que os estudantes enviam (aba Professor).
- Funciona sem internet depois da primeira abertura.

Endereço: https://emfalped-source.github.io/emfal/

## Autoria e direitos

© 2026 Pedro Ricardo Motta Mattos Fernandez (@pedror_motta). Todos os direitos reservados — ver [LICENSE](LICENSE).
O código está público só porque o GitHub Pages exige; isso não autoriza cópia nem reuso fora da EMFAL.
