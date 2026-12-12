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
'
' ONDE MEXER: só na linha do ENDERECO_GOOGLE abaixo.
' PALAVRA_SECRETA: opcional (por enquanto em branco). Se um dia ligar, a mesma palavra vai no código do Google.
' ==========================================================================================
Private Const ENDERECO_GOOGLE As String = "COLE-AQUI-O-ENDERECO-DO-GOOGLE"
Private Const PALAVRA_SECRETA As String = ""
Private Const NOME_DA_ABA As String = "vendas"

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
    linhas = Split(Replace(resposta, vbCr, ""), vbLf)
    For i = 1 To UBound(linhas)
        c = Split(linhas(i), vbTab)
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
                ElseIf escolha = vbCancel Then
                    AnotarBoasVindas c(1), "Não mandar"
                End If
            End If
        End If
    Next i
Fim:
End Sub

' Avisa o Google o que foi escolhido (fica na aba "Mensagens"). Sem internet: pergunta de novo no próximo salvamento.
Private Sub AnotarBoasVindas(ByVal numero As String, ByVal status As String)
    On Error Resume Next
    Dim http As Object
    Set http = CreateObject("MSXML2.ServerXMLHTTP.6.0")
    http.setTimeouts 5000, 5000, 20000, 20000
    http.Open "POST", ENDERECO_GOOGLE, False
    http.setRequestHeader "Content-Type", "text/plain; charset=utf-8"
    http.send PALAVRA_SECRETA & vbLf & "#BOASVINDAS" & vbTab & numero & vbTab & status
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
