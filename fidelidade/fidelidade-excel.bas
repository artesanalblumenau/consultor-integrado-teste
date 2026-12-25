' ==========================================================================================
' PROGRAMA DE FIDELIDADE - Artesanal Blumenau (Excel do Luciano, Windows)
' Cole TUDO isto em "EstaPasta_de_trabalho" (ThisWorkbook) no editor de macros (Alt+F11).
'
' Ao SALVAR a planilha, manda para o Google SÓ as linhas de Perfume Masculino / Feminino / Unissex
' (coluna B) que têm WhatsApp, e SÓ estas colunas:
'   A (Qtd), B (Tipo), D (Ml), AA (Comprador), AB (WhatsApp), AC (SITUAÇÃO), AD (Data Venda).
' O nome do comprador vai só para a SUA planilha Google (o site nunca mostra nome).
' Valores, custos e o resto NÃO saem do seu computador.
' Cada envio SUBSTITUI o anterior: salvar várias vezes nunca soma em dobro.
' Sem internet: a planilha salva normal e só aparece um aviso; vai no próximo salvamento.
' Cliente NOVO com compra "Pago" que conta: aparece uma janelinha para mandar a mensagem de boas-vindas pelo WhatsApp.
' Cliente que completou 10 perfumes: aparece outra janelinha, com a mensagem do brinde e o prazo de 30 dias para retirar.
' Coluna "Fidelidade" (título na linha 1): fica "Sim" em todas as linhas de quem recebeu a mensagem.
' Ao salvar, o WhatsApp (coluna AB) fica no padrão "(47) 99932-1202", digitado de qualquer jeito.
'
' ONDE MEXER: só na linha do ENDERECO_GOOGLE abaixo.
' PALAVRA_SECRETA: opcional (por enquanto em branco). Se um dia ligar, a mesma palavra vai no código do Google.
' ==========================================================================================
Private Const ENDERECO_GOOGLE As String = "COLE-AQUI-O-ENDERECO-DO-GOOGLE"
Private Const PALAVRA_SECRETA As String = ""
Private Const NOME_DA_ABA As String = "vendas"

' Antes de salvar: coloca o WhatsApp (coluna AB) no padrão "(47) 99932-1202" (pedido do Luciano, 13/12).
' Pode digitar de qualquer jeito (com ou sem espaço, traço, 55 ou o 9). Número sem DDD ou incompleto fica como está.
Private Sub Workbook_BeforeSave(ByVal SaveAsUI As Boolean, Cancel As Boolean)
    PadronizarWhatsapp
End Sub

Private Sub Workbook_AfterSave(ByVal Success As Boolean)
    If Success Then EnviarFidelidade
End Sub

Private Sub EnviarFidelidade()
    On Error GoTo Falhou
    If InStr(ENDERECO_GOOGLE, "script.google.com") = 0 Then Exit Sub   ' ainda não configurado

    Dim ws As Worksheet
    Set ws = Me.Worksheets(NOME_DA_ABA)
    Dim ultima As Long
    ultima = ws.Cells(ws.Rows.Count, "AB").End(xlUp).Row

    Dim texto As String, r As Long, total As Long
    texto = PALAVRA_SECRETA
    For r = 2 To ultima
        If Limpo(ws.Cells(r, "AB").Value) <> "" And EhPerfume(ws.Cells(r, "B").Value) Then
            texto = texto & vbLf & r & vbTab & _
                Limpo(ws.Cells(r, "A").Value) & vbTab & _
                Limpo(ws.Cells(r, "B").Value) & vbTab & _
                Limpo(ws.Cells(r, "D").Value) & vbTab & _
                Limpo(ws.Cells(r, "AB").Value) & vbTab & _
                Limpo(ws.Cells(r, "AC").Value) & vbTab & _
                DataIso(ws.Cells(r, "AD").Value) & vbTab & _
                Limpo(ws.Cells(r, "AA").Value)
            total = total + 1
        End If
    Next r

    Dim http As Object
    Set http = CreateObject("MSXML2.ServerXMLHTTP.6.0")
    http.setTimeouts 5000, 5000, 20000, 20000
    http.Open "POST", ENDERECO_GOOGLE, False
    http.setRequestHeader "Content-Type", "text/plain; charset=utf-8"
    http.send texto

    If http.Status = 200 And Left(http.responseText, 2) = "OK" Then
        Application.StatusBar = "Fidelidade atualizada às " & Format(Now, "hh:mm") & " (" & total & " vendas com WhatsApp)."
        PerguntarBoasVindas http.responseText
    ElseIf http.Status = 302 Then
        Application.StatusBar = "Fidelidade enviada às " & Format(Now, "hh:mm") & " (" & total & " vendas com WhatsApp)."
    Else
        MsgBox "A fidelidade NÃO foi atualizada." & vbLf & "Resposta do Google: " & http.Status & " " & Left(http.responseText, 150) & vbLf & vbLf & _
               "A planilha foi salva normalmente.", vbExclamation, "Fidelidade"
    End If
    Exit Sub

Falhou:
    MsgBox "A fidelidade não foi atualizada (sem internet ou o Google não respondeu)." & vbLf & _
           "A planilha foi salva normalmente; a fidelidade vai no próximo salvamento." & vbLf & vbLf & _
           "Detalhe: " & Err.Description, vbExclamation, "Fidelidade"
End Sub

' Mensagem de boas-vindas (pedido do Luciano, 12/12): para cada cliente NOVO com compra "Pago" que conta,
' o Google devolve uma linha "BOASVINDAS <TAB> número <TAB> nome e telefone <TAB> link do WhatsApp".
'   Sim      = abre o WhatsApp com o texto pronto (você só aperta enviar) e anota "Enviada".
'   Não      = agora não; pergunta de novo no próximo salvamento.
'   Cancelar = não mandar para esse cliente (anota "Não mandar" e não pergunta mais).
Private Sub PerguntarBoasVindas(ByVal resposta As String)
    On Error GoTo Fim
    Dim linhas() As String, i As Long, c() As String, escolha As VbMsgBoxResult
    Dim enviados As Object
    Set enviados = CreateObject("Scripting.Dictionary")
    linhas = Split(Replace(resposta, vbCr, ""), vbLf)
    For i = 1 To UBound(linhas)
        c = Split(linhas(i), vbTab)
        If UBound(c) >= 1 Then
            If c(0) = "ENVIADA" Then enviados(c(1)) = True
        End If
        If UBound(c) >= 3 Then
            If c(0) = "BOASVINDAS" Then
                escolha = MsgBox("Cliente novo no programa de fidelidade:" & vbLf & c(2) & vbLf & vbLf & _
                    "Enviar a mensagem de boas-vindas pelo WhatsApp agora?" & vbLf & vbLf & _
                    "Sim = abre o WhatsApp com o texto pronto" & vbLf & _
                    "Não = agora não (pergunta de novo no próximo salvamento)" & vbLf & _
                    "Cancelar = não mandar para este cliente", vbYesNoCancel + vbQuestion, "Fidelidade - boas-vindas")
                If escolha = vbYes Then
                    Me.FollowHyperlink c(3)
                    AnotarBoasVindas c(1), "Enviada"
                    enviados(c(1)) = True
                ElseIf escolha = vbCancel Then
                    AnotarBoasVindas c(1), "Não mandar"
                End If
            End If
            ' Completou 10 perfumes (pedido do Luciano, 25/12): BRINDE, número, nome e telefone, link, nº do brinde, prazo.
            If c(0) = "BRINDE" And UBound(c) >= 5 Then
                escolha = MsgBox("Cliente completou 10 perfumes e ganhou o brinde:" & vbLf & c(2) & vbLf & vbLf & _
                    "Enviar a mensagem pelo WhatsApp agora?" & vbLf & _
                    "Prazo para retirar: até " & Mid(c(5), 9, 2) & "/" & Mid(c(5), 6, 2) & "/" & Left(c(5), 4) & vbLf & vbLf & _
                    "Sim = abre o WhatsApp com o texto pronto" & vbLf & _
                    "Não = agora não (pergunta de novo no próximo salvamento)" & vbLf & _
                    "Cancelar = não mandar para este cliente (fica sem prazo)", vbYesNoCancel + vbQuestion, "Fidelidade - completou 10")
                If escolha = vbYes Then
                    Me.FollowHyperlink c(3)
                    AvisarGoogle "#BRINDE" & vbTab & c(1) & vbTab & "Enviada" & vbTab & c(4) & vbTab & c(5)
                ElseIf escolha = vbCancel Then
                    AvisarGoogle "#BRINDE" & vbTab & c(1) & vbTab & "Não mandar" & vbTab & c(4) & vbTab & c(5)
                End If
            End If
        End If
    Next i
Fim:
    On Error Resume Next
    If Not enviados Is Nothing Then MarcarColunaFidelidade enviados
End Sub

' Coluna "Fidelidade" (pedido do Luciano, 13/12): "Sim" em TODAS as linhas dos clientes que receberam a boas-vindas,
' inclusive nas compras lançadas depois. Em branco = a mensagem não foi. A coluna é achada pelo título "Fidelidade"
' na linha 1 (se não achar, não escreve nada). Só preenche célula vazia: nunca apaga o que você escreveu.
' Obs.: como escreve depois de salvar, o Excel pede para salvar de novo ao fechar (pode salvar, não duplica nada).
Private Sub MarcarColunaFidelidade(ByVal enviados As Object)
    On Error GoTo Fim
    If enviados.Count = 0 Then Exit Sub
    Dim ws As Worksheet, colFid As Long, j As Long, ultimaCol As Long, ultima As Long, r As Long, n As String
    Set ws = Me.Worksheets(NOME_DA_ABA)
    ultimaCol = ws.Cells(1, ws.Columns.Count).End(xlToLeft).Column
    For j = 1 To ultimaCol
        If LCase(Trim(CStr(ws.Cells(1, j).Value))) = "fidelidade" Then colFid = j: Exit For
    Next j
    If colFid = 0 Then Exit Sub
    ultima = ws.Cells(ws.Rows.Count, "AB").End(xlUp).Row
    For r = 2 To ultima
        n = NumeroWhatsapp(ws.Cells(r, "AB").Value)
        If n <> "" Then
            If enviados.Exists(n) Then
                If Limpo(ws.Cells(r, colFid).Value) = "" Then ws.Cells(r, colFid).Value = "Sim"
            End If
        End If
    Next r
Fim:
End Sub

Private Sub PadronizarWhatsapp()
    On Error GoTo Fim
    Dim ws As Worksheet, ultima As Long, r As Long, p As String
    Set ws = Me.Worksheets(NOME_DA_ABA)
    ultima = ws.Cells(ws.Rows.Count, "AB").End(xlUp).Row
    For r = 2 To ultima
        p = NumeroPadrao(NumeroWhatsapp(ws.Cells(r, "AB").Value))
        If p <> "" And Limpo(ws.Cells(r, "AB").Value) <> p Then ws.Cells(r, "AB").Value = "'" & p
    Next r
Fim:
End Sub

' "47999321202" → "(47) 99932-1202"; fixo "4733334444" → "(47) 3333-4444". Vazio continua vazio.
Private Function NumeroPadrao(ByVal n As String) As String
    If n = "" Then NumeroPadrao = "": Exit Function
    NumeroPadrao = "(" & Left(n, 2) & ") " & Mid(n, 3, Len(n) - 6) & "-" & Right(n, 4)
End Function

' Mesmo jeito do Google: só os números, sem o 55; celular antigo sem o 9 ganha o 9. Inválido = "".
Private Function NumeroWhatsapp(ByVal v As Variant) As String
    Dim s As String, d As String, i As Long, ch As String
    s = Limpo(v)
    For i = 1 To Len(s)
        ch = Mid(s, i, 1)
        If ch >= "0" And ch <= "9" Then d = d & ch
    Next i
    If (Len(d) = 12 Or Len(d) = 13) And Left(d, 2) = "55" Then d = Mid(d, 3)
    If Len(d) = 10 Then
        If InStr("6789", Mid(d, 3, 1)) > 0 Then d = Left(d, 2) & "9" & Mid(d, 3)
    End If
    If Len(d) = 10 Or Len(d) = 11 Then NumeroWhatsapp = d Else NumeroWhatsapp = ""
End Function

' Avisa o Google o que foi escolhido (fica na aba "Mensagens"). Sem internet: pergunta de novo no próximo salvamento.
Private Sub AnotarBoasVindas(ByVal numero As String, ByVal status As String)
    AvisarGoogle "#BOASVINDAS" & vbTab & numero & vbTab & status
End Sub

Private Sub AvisarGoogle(ByVal aviso As String)
    On Error Resume Next
    Dim http As Object
    Set http = CreateObject("MSXML2.ServerXMLHTTP.6.0")
    http.setTimeouts 5000, 5000, 20000, 20000
    http.Open "POST", ENDERECO_GOOGLE, False
    http.setRequestHeader "Content-Type", "text/plain; charset=utf-8"
    http.send PALAVRA_SECRETA & vbLf & aviso
End Sub

' Texto da célula sem TAB nem quebra de linha. Número grande (WhatsApp) vai sem "E+10" e sem vírgula.
Private Function Limpo(ByVal v As Variant) As String
    If IsError(v) Or IsEmpty(v) Then Limpo = "": Exit Function
    Dim s As String
    If VarType(v) = vbDouble Or VarType(v) = vbCurrency Or VarType(v) = vbLong Or VarType(v) = vbInteger Then
        If v = Int(v) Then s = Format(v, "0") Else s = CStr(v)
    Else
        s = CStr(v)
    End If
    s = Replace(Replace(Replace(s, vbTab, " "), vbCr, " "), vbLf, " ")
    Limpo = Trim(s)
End Function

' Só Perfume Masculino, Perfume Feminino ou Perfume Unissex (difusor, vela etc. não saem do computador).
Private Function EhPerfume(ByVal v As Variant) As Boolean
    Dim t As String
    t = LCase(Application.WorksheetFunction.Trim(Limpo(v)))
    EhPerfume = (t = "perfume masculino" Or t = "perfume feminino" Or t = "perfume unissex")
End Function

' Data no formato AAAA-MM-DD (o Google entende sem confusão de dia/mês).
Private Function DataIso(ByVal v As Variant) As String
    If IsError(v) Or IsEmpty(v) Then DataIso = "": Exit Function
    If IsDate(v) Then DataIso = Format(CDate(v), "yyyy-mm-dd") Else DataIso = ""
End Function
