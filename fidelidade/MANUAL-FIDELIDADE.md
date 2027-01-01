# Fidelidade AB: manual do Luciano

Atualizado em 01/01/2027. Explica como o programa funciona e para que serve cada parte: o Excel, cada aba da planilha Google e o site.
Os códigos atuais ficam no projeto, na pasta `fidelidade/` do GitHub. Se precisar colar de novo, peça ao Claude o código inteiro.

## 1. A regra do programa
- A cada **10 perfumes** comprados em **um ano**, o cliente ganha **1 perfume de 60 ml**. Se comprar 20 no ano, ganha 2.
- O ano começa na **1ª compra** do cliente e não recomeça quando ele ganha o brinde.
- O que sobrar vale até o fim desse ano. Depois a contagem **zera sozinha** (fica registrado no Histórico), e a próxima compra abre um ano novo.
- Só contam:
  - vendas com SITUAÇÃO **"Pago"**;
  - do tipo **Perfume Masculino, Feminino ou Unissex**;
  - de **60 ou 100 ml**.
- Vale a **Data Venda** (coluna AD), não a data do pagamento.
- O cliente é o **número de WhatsApp** (coluna AB). Um número = um cliente.
- **Não tem inscrição:** todo mundo que compra a partir da data de início já participa.

## 2. O Excel (planilha de vendas no seu computador)
- O arquivo precisa ser **.xlsm** ("Pasta de Trabalho Habilitada para Macro"). Se for salvo como .xlsx, o Excel **apaga o código**.
- Se aparecer a faixa amarela **"Habilitar Conteúdo"**, clique nela.
- **Ao salvar**, o Excel faz sozinho:
  1. arruma o WhatsApp (coluna AB) no padrão **(47) 99932-1202**, digitado de qualquer jeito. Número sem DDD fica como está;
  2. manda para o Google só as vendas de perfume com WhatsApp. Valores e custos **não saem** do computador;
  3. se a mensagem de boas-vindas estiver ligada, mostra a **janelinha** para cada cliente novo;
  4. marca **"Sim"** na coluna **Fidelidade** de todas as linhas de quem já recebeu a boas-vindas.
- **Rodapé do Excel depois de salvar:** "Fidelidade atualizada às hh:mm" = deu certo. Se não aparecer, o código pode ter sumido (Alt+F11 vazio) ou faltou internet.
- **Colunas usadas:**
  - **A** Qtd;
  - **B** Tipo;
  - **D** Ml;
  - **AA** Comprador (só o nome; se não souber o nome, **deixe em branco**, não coloque o número);
  - **AB** WhatsApp;
  - **AC** SITUAÇÃO;
  - **AD** Data Venda;
  - **Fidelidade** (título na linha 1): "Sim" = a boas-vindas foi enviada; em branco = não foi. Ela não diz quem participa.
- **Cliente completou 10:** aparece outra janelinha, com a mensagem do brinde (parte 4b).
- **Brinde entregue:** lance uma linha com o WhatsApp do cliente, perfume de 60 ml e **SITUAÇÃO = Brinde**.

## 3. A planilha Google "Fidelidade AB": cada aba
| Aba | Para que serve | Você mexe? |
|---|---|---|
| **Config** | As chaves do programa (ver abaixo) | **Sim** |
| **Saldos** | **Quem está participando** (coluna "Participando") e quantos perfumes cada um tem. Amarelo = tem brinde para retirar | Não. É refeita a cada salvamento do Excel |
| **Vendas** | Cópia das vendas de perfume que vieram do Excel, **de todas as datas**. Não quer dizer que a pessoa participa | Não. Volta igual a cada salvamento |
| **Histórico** | Quando alguém ganhou brinde, retirou ou zerou o ano | Não |
| **Avisos** | Problemas de digitação: WhatsApp sem DDD, Data Venda vazia, brinde lançado sem ter 10 | Só ler e corrigir no Excel |
| **Texto da mensagem** | Os textos das duas mensagens (boas-vindas e 10 perfumes), com uma prévia pronta de cada | Só as células **B3** (boas-vindas) e **B11** (10 perfumes), se quiser mudar. Vazia = texto original |
| **Brindes** | Quem recebeu a mensagem dos 10 perfumes, até quando pode retirar e a situação. Vermelho = prazo vencido. Nasce sozinha na 1ª mensagem | Só a coluna **Retirar até**, para dar mais prazo. Para o Excel perguntar de novo, apague **a linha** |
| **Mensagens** | Controle da **boas-vindas**: Enviada, Não mandar ou Já era cliente | Só para mandar de novo a alguém: apague **a linha** dele |

### Aba Config
| Célula | O que faz |
|---|---|
| **B1** Data de início | Só contam vendas **a partir dessa data** (pela Data Venda). Escreva completa: **18/12/2026** (fica encostada à direita). Vazia = contam todas as vendas antigas. Pode ser data futura: aí a Saldos fica vazia até lá |
| **B2** Fidelidade no site | **ATIVO** = a página "Fidelidade" aparece no site. **ENCERRANDO** = ninguém novo entra, e quem já participa termina os 10 (parte 3b). **DESATIVADO** = some do site (a contagem continua) |
| **B3** Mensagem de boas-vindas | **ATIVO** = aparece a janelinha no Excel para cliente novo. **DESATIVADO** = nenhuma janelinha (o resto continua) |
| **B4** Mensagem dos 10 perfumes | **ATIVO** = aparece a janelinha quando o cliente completa 10. **DESATIVADO** = não aparece |

Mudou alguma coisa na Config? **Salve o Excel uma vez** para a Saldos se atualizar.

## 3b. Encerrar o programa sem prejudicar ninguém
- **Para que serve:** acabar com a fidelidade deixando quem já está no meio ir até o final.
- **Caminho:** aba Config, célula **B2**, escolha **ENCERRANDO**. Depois salve o Excel uma vez.
- **O que acontece:**
  - a data de hoje é anotada sozinha embaixo, em "Último dia para entrar". Pode corrigir, se quiser outro dia;
  - a Fidelidade sai do menu do site. Quem participa consulta pelo link que recebeu no WhatsApp;
  - cliente novo não entra e não recebe boas-vindas;
  - quem já tinha perfumes contando continua até **fechar 10** ou até acabar o ano dele. Fechou 10: ganha o brinde, e a sobra não conta mais.
- **Quando ninguém mais estiver no meio** (aba Saldos), escolha **DESATIVADO**.
- **Voltar com o programa:** escolha **ATIVO**. Quem ainda estava no meio segue com o que tem, e o resto começa do zero.
- **Escolheu sem querer?** Volte para ATIVO **no mesmo dia**: a data some e nada muda. Percebeu depois: escolha ATIVO e apague as duas datas daquela linha.
- **Não apague as datas dos encerramentos de verdade:** a conta precisa delas.

## 4. Mensagem de boas-vindas (janelinha no Excel)
- Aparece uma vez só na vida de cada cliente, na 1ª compra que conta.
- Os botões:
  - **Sim:** abre o WhatsApp com o texto pronto, e você só aperta enviar;
  - **Não:** agora não, e pergunta de novo no próximo salvamento;
  - **Cancelar ou X:** não manda para esse cliente.
- **Texto** (fica na aba **Texto da mensagem**, B3; NOME vira o nome do cliente e LINK vira o endereço da página): "Oi, Maria! Obrigado pela compra na Artesanal Blumenau! Você já está participando do nosso programa de fidelidade..." com o link da página. Sem nome: "Oi! Obrigado...".
- **Ligar depois de um tempo desligada:**
  - **Mandar para todos desde a data da B1:** coloque B3 = ATIVO e salve. **Não apague** a aba Mensagens.
  - **Mandar só para os novos dali em diante:** apague a aba Mensagens **inteira**, coloque B3 = ATIVO e salve. Os que já existem viram "Já era cliente".
- Fora isso, **nunca apague a aba Mensagens inteira**, só linhas.

## 4b. Mensagem dos 10 perfumes e prazo para retirar
- Ao salvar o Excel, quem completou 10 aparece numa janelinha, com o prazo escrito: **30 dias corridos a partir do dia em que você manda**.
  - **Sim:** abre o WhatsApp com o texto pronto e guarda a data na aba **Brindes**;
  - **Não:** pergunta de novo no próximo salvamento (a data anda junto);
  - **Cancelar ou X:** não manda e não põe prazo nesse brinde.
- Uma mensagem por brinde. Quem ganha o segundo recebe outra. Se você já lançou a entrega (SITUAÇÃO = Brinde), não pergunta.
- **Prazo vencido não tira o brinde.** A aba Brindes mostra "PRAZO VENCIDO (você decide)":
  - para dar mais prazo, mude a data em **Retirar até** (a página do cliente mostra a data nova);
  - para encerrar, lance no Excel uma linha com SITUAÇÃO = Brinde (sai como "Retirado").

## 5. O site
- No menu **Informações → Fidelidade**, o cliente digita o WhatsApp e vê: **"Maria, você tem 3 de 10 perfumes."**, com os frasquinhos e o prazo.
- Ele vê só o **primeiro nome** e a contagem. Nunca sobrenome, telefone ou o que comprou.
- Com brinde: "Parabéns, Maria! Você tem 1 perfume de 60 ml por nossa conta." Se a mensagem dos 10 foi enviada, mostra também até que dia retirar.
- Está no site oficial: **https://www.artesanalblumenau.com.br/#informacoes-fidelidade**. No computador é o botão **Fidelidade** do topo; no celular fica em **Informações**. Com o programa desligado (Config B2), ela não aparece.

## 6. E-mail
- Quando um cliente chega a 10, você recebe um e-mail com o **nome e o WhatsApp** dele.
- No editor do Google, **Executar → testarEmailBrinde** manda de novo a lista de todos com brinde para retirar.

## 7. Problemas comuns
| Problema | Causa e solução |
|---|---|
| A Saldos não mudou | O Excel não mandou: veja o rodapé "Fidelidade atualizada". Se Alt+F11 estiver vazio, o arquivo foi salvo como .xlsx. Salve como .xlsm e cole o código de novo |
| Cliente não aparece na Saldos | Compra antes da data da B1, SITUAÇÃO diferente de "Pago", tipo ou ml que não contam, ou WhatsApp sem DDD (veja a aba Avisos) |
| A janelinha não aparece para um cliente | Ele já está na aba Mensagens (apague a linha dele) ou a B3 está DESATIVADO |
| Aparecem janelinhas de clientes antigos | A B1 está vazia ou a aba Mensagens foi apagada. Use Cancelar ou ajuste a B1 |
| O nome não aparece no site | Coluna Comprador vazia ou com número: aparece só "Você tem..." (normal) |

## 8. Atualizar o código do Google (quando o Claude mandar um novo)
1. Abra a planilha "Fidelidade AB" e vá em **Extensões → Apps Script**.
2. **Ctrl+A**, apague tudo, cole o código novo **inteiro** e clique em **Salvar**.
3. **Implantar → Gerenciar implantações → lápis → Versão: Nova versão → Implantar**.
   - **Nunca** use "Nova implantação", que muda o endereço e quebra o Excel e o site.
