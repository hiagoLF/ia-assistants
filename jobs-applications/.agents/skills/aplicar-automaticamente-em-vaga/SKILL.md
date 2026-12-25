---
name: aplicar-automaticamente-em-vaga
description: Coordenar a candidatura completa de Hiago a uma vaga específica quando ele pedir para se candidatar, da leitura do anúncio no Chrome externo à confirmação do envio. Encaminhar avaliações e pedidos de materiais avulsos às skills correspondentes.
---

# Aplicar automaticamente em vaga

Siga o `AGENTS.md` e as referências locais. O agente principal coordena três etapas em sequência e delega cada uma ao subagente indicado. Se um modelo ou o Chrome externo estiver indisponível, obtenha autorização antes de usar uma alternativa.

## 1. Extrair a vaga e o formulário

- Use um subagente `gpt-6.1-terra` com `reasoning_effort: medium` no Chrome externo (`chrome`). Abra a vaga e colete a descrição e o formulário na mesma leitura sempre que estiverem disponíveis juntos.
- Salve a descrição integral em UTF-8 em um arquivo temporário exclusivo da execução, fora do projeto. Repasse apenas o caminho absoluto do arquivo e os dados necessários para avançar: título, empresa, URL, ID da aba, condições relevantes, requisitos para a avaliação, campos do formulário, opções, limites e documentos exigidos ou opcionais. Deixe a aba aberta para a etapa 3.
- O principal aplica os critérios de [avaliação da vaga](../is-this-job-for-me/SKILL.md) com o repasse e consulta trechos da descrição quando precisar esclarecer um critério. Reutilize as respostas pertinentes já fornecidas ou salvas em [referências de formulário](../../../references/form-answers.md). Agrupe em uma rodada numerada as dúvidas restantes que podem mudar o envio. Aguarde as respostas antes de preencher os campos correspondentes.

## 2. Preparar os materiais

- Use um subagente `gpt-6.2-sol` com `reasoning_effort: medium` para preparar os PDFs e as respostas em inglês. Aplique a [adaptação do currículo](../fit-resume-for-job/SKILL.md) e a [renderização dos PDFs](../build-resume-cover-letter-from-template/SKILL.md), seguindo as regras de arquivos do projeto.
- Encaminhe ao subagente o caminho temporário e os campos pertinentes. Ele lê a descrição diretamente do arquivo, copia a fonte para o material exigido pelo fluxo de adaptação e repassa os resultados sem transcrever a descrição. O principal remove o arquivo temporário após a etapa de materiais ou quando encerrar o fluxo sem usá-lo.
- Reaproveite o [currículo-base do projeto](../../../references/resume-original.md). Quando houver um currículo validado para um foco semelhante, aproveite a seleção e a estrutura de realizações já disponíveis nas fontes. Confira fatos, métricas e contatos no currículo-base e nas correções mais recentes do usuário. Adapte os trechos relevantes e use a contagem automática de páginas do renderer como única verificação do PDF. O agente não abre o PDF nem extrai seu texto. Gere cover letter quando a vaga exigir ou o usuário pedir.
- Repasse os caminhos absolutos dos PDFs finais, as respostas verificadas com os limites aplicáveis e eventuais lacunas. Em cada repasse, inclua apenas o que a próxima etapa precisa para avançar.

## 3. Preencher, enviar e verificar

- Use um novo subagente `gpt-6.1-terra` com `reasoning_effort: medium` no Chrome externo. Selecione pelo ID a mesma aba da etapa 1 e preencha o formulário com as respostas e os PDFs validados.
- Confira campos e anexos em uma única revisão. Com autorização explícita para a candidatura à vaga específica, envie uma vez e procure a confirmação no próprio site. Se o resultado for ambíguo, verifique o estado antes de tentar novamente. Se houver uma etapa que dependa de ação do usuário, preserve o estado e indique o que falta.
- Deixe a aba do Chrome aberta ao final, na confirmação ou no ponto onde o processo parou. Retorne ao principal o resultado observado, a URL da confirmação quando houver e quaisquer pendências. O principal entrega o resultado e os links dos materiais finais.

## Medir consumo quando solicitado

Guarde em contexto o identificador do coordenador e, para cada etapa executada, o ID do subagente ou seu caminho de agente e os horários de início e fim. Use os identificadores e horários retornados pelas ferramentas de delegação e conclusão. Se só houver o caminho do agente, associe-o ao ID de sessão na leitura final. Registre esses dados junto com os repasses normais, sem criar arquivos de acompanhamento.

Quando todas as etapas solicitadas terminarem, faça **uma única consulta em lote aos logs locais**. Leia os contadores acumulados das sessões identificadas, deduza a entrada em cache da entrada total para obter a entrada fora do cache e informe a saída. Reporte separadamente o consumo do coordenador quando houver uma amostra comparável. Use os registros de cinco horas mais próximos dos limites de cada etapa para informar a variação observada, em pontos percentuais, quando disponível. O medidor é compartilhado pela conta. Informe as amostras ausentes e mantenha a leitura dos logs para o fim da execução.
