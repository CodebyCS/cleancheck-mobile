# Sprint 7 — matriz de validação da build e dos dispositivos (issue #134)

Data do ensaio: 28/11/2026 (Europe/Lisbon). Branch observada no GitHub Desktop: `feat/sprint7-final-build-device-matrix`.

## Dispositivo e ambiente

| Aparelho | Sistema | Ambiente/API | Build e responsável |
|---|---|---|---|
| Emulador `Medium_Phone_API_37.0:5554` | Android 17, API 37 | API local do computador, `http://10.0.2.2:8000/api` | App instalada e aberta. ID/versão da build e commit incluído no APK não foram registados. Ensaio assistido nesta sessão; responsável humano a confirmar. |
| Aparelho físico | — | — | Não testado; o alvo físico acordado pela equipa não está identificado neste registo. |

A app foi usada no emulador instalado, sem Expo Go ou Metro durante os passos observados. Como o ID da build não foi anotado, não é possível provar que o APK instalado corresponde exatamente ao commit atual da branch Sprint 7.

## Matriz de cenários

| Área | Cenário | Resultado | Evidência/limitação |
|---|---|---|---|
| Login | Credenciais fictícias válidas na API local | **Passou** | Sessão de prestador iniciada e percurso de tarefas acessível. Não incluir palavra-passe neste documento. |
| Login | Credenciais inválidas | **Passou** | A app apresentou erro de autenticação; não indicou sucesso. |
| Agenda | Lista Hoje/Próximas e detalhe | **Passou** | As tarefas foram consultadas na app e o detalhe abriu com dados da API local. A agenda começou vazia; depois foi usada a tarefa fictícia preparada pelo utilizador. |
| API | Comunicação com a API local | **Passou** | A app carregou dados protegidos no emulador através de `10.0.2.2:8000`. |
| Câmara | Capturar e enviar imagem fictícia | **Passou** | A app confirmou o envio. Consulta somente de leitura à base local encontrou evidências fotográficas IDs 3 e 4 associadas à tarefa fictícia 7; ambos os ficheiros existem no armazenamento privado e os registos têm autor associado. |
| Galeria | Selecionar e enviar imagem fictícia | **Passou** | A app confirmou o envio. Os registos IDs 3 e 4 acima confirmam duas fotografias persistidas na mesma tarefa; esta consulta não identifica a origem de cada registo, pelo que a associação individual câmara/galeria não é afirmada aqui. |
| Ficheiros | Selecionar GIF não aceite | **Passou** | No emulador, selecionado o ficheiro fictício `CleanCheck-Test-Unsupported.gif`. A app mostrou “Formato não aceite. Usa JPG, PNG, WEBP, HEIC ou HEIF.” e não indicou sucesso. |
| Ficheiros | Selecionar foto acima do limite | **Passou** | No emulador, selecionado `CleanCheck-Test-Photo-Over-10MB.png` (11 MiB). A app mostrou “A fotografia não pode ter mais de 10 MB.” e não indicou sucesso. |
| Permissões | Recusar acesso à câmara | **Passou** | Após a permissão ser revogada manualmente, o Android apresentou o pedido; ao recusar, a app mostrou “Sem acesso à câmara. Permite a utilização nas definições e tenta novamente.” e a opção “Abrir definições”. |
| Permissões | Tentar novamente após conceder câmara | **Passou** | Depois de o utilizador voltar a conceder acesso, a captura funcionou e a app confirmou o upload pela API como evidência ID 5. A evidência ficou carregada para associação; não foi submetido “Registar vistoria de saída”, portanto este teste não confirma a associação à vistoria. |
| Permissões | Abrir galeria com acesso a fotos revogado | **Passou** | O seletor de fotos Android abriu sem pedir permissão de leitura de fotos. Não foi selecionado nenhum ficheiro neste passo. Neste fluxo do Photo Picker, a recusa de uma permissão de galeria não se aplica. |
| Vídeo | Selecionar MP4 fictício válido e enviar | **Passou** | O emulador selecionou o vídeo de teste e a API guardou a evidência ID 6 (`video/mp4`, 62.202 bytes) na tarefa fictícia 7. |
| Vídeo | Ficheiro acima do limite de 50 MiB | **Passou** | MP4 fictício de 53.539.578 bytes. A app mostrou “O vídeo não pode ter mais de 50 MB.” e não confirmou o envio. Consulta à API após o teste não encontrou esse ficheiro entre as evidências guardadas. |
| Sessão | Revogar o token e efetuar pedido protegido | **Passou** | Foi revogado apenas o token local associado à sessão fictícia mais recente. Ao voltar à lista protegida, a app regressou ao login; não mostrou falso sucesso. A tarefa e as evidências não foram alteradas por este passo. |

## Resumo

- **Testes manuais concluídos:** login válido e inválido; agenda/detalhe; comunicação com API local; captura e seleção de imagens; confirmação de persistência das evidências IDs 3 e 4; sessão expirada após revogação do token local; rejeição no cliente de GIF e de foto acima de 10 MB; recusa de câmara com mensagem e ligação para Definições; nova captura após conceder acesso, com upload confirmado como evidência ID 5; abertura do Photo Picker sem permissão de fotos.
- **Vídeo confirmado:** seleção/envio de MP4 e rejeição por tamanho acima do limite passaram. A associação da evidência ID 5 à vistoria de saída não foi confirmada (o registo não foi submetido).
- **Vídeo por validar:** captura pela câmara e mensagem apresentada pela app para formato inválido.
- **Limite de dispositivo/build:** só foi testado o emulador. Falta confirmar os aparelhos alvo com a equipa e registar o ID/versão da build e o commit incorporado.
- **Testes automatizados:** `npm test` — 40 passaram, 0 falharam. Inclui validação unitária de MIME, limites de foto/vídeo e duração. Estes testes não substituem os cenários manuais de permissões ou seleção dos ficheiros no dispositivo.

A matriz regista os cenários executados com sucesso e não representa, por si só, validação integral da issue #134.


## Atualização de 28/11/2026

- A sessão fictícia foi terminada por revogação do token local; a app regressou ao login após pedido protegido (teste manual aprovado).
- Após autenticação manual do utilizador, foram selecionados no emulador os dois ficheiros fictícios preparados. O GIF foi recusado por formato e a foto de 11 MiB foi recusada pelo limite de 10 MB, sem mensagem de sucesso.
- Depois de o utilizador revogar a permissão, a câmara foi recusada no diálogo do Android; a app apresentou a mensagem de falta de acesso e a ação “Abrir definições”. O Photo Picker abriu com a permissão de fotos revogada, sem pedir acesso amplo à galeria; nenhum ficheiro foi selecionado nesse passo. Depois de o utilizador conceder novamente a câmara, a captura foi repetida e a API confirmou o upload da evidência ID 5. O registo da vistoria não foi submetido.
- A permissão do ADB foi recuperada; o emulador emulator-5554 está disponível. Os ficheiros de teste estão em /sdcard/Pictures/CleanCheckTest/ e não foram associados à tarefa nem à base de dados.
- O utilizador revogou manualmente as permissões antes do ensaio de recusa. A câmara foi testada com acesso negado; o Photo Picker abriu sem permissão de fotos. Após a concessão manual da câmara, a repetição da captura e do upload foi confirmada pela API (evidência ID 5).

## Atualização de 29/11/2026 — ensaio de vídeo

- A seleção e o upload do MP4 fictício foram confirmados pela API como evidência ID 6, tipo `video`, MIME `video/mp4`, tamanho 62.202 bytes, associado à tarefa 7.
- O MP4 fictício acima do limite tinha 53.539.578 bytes. A app apresentou “O vídeo não pode ter mais de 50 MB.” e bloqueou o envio; a consulta à API confirmou que esse ficheiro não foi guardado.
- Esta atualização regista resultados manuais do emulador; nenhum teste automatizado foi executado nesta atualização.


