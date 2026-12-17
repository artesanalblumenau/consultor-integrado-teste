' ==========================================================================================
' WHATSAPP NO PADRAO AO APERTAR ENTER - Artesanal Blumenau (pedido do Luciano, 15/12/2026)
' Cole TUDO isto na ABA DAS VENDAS (no editor Alt+F11, clique duas vezes no nome da aba),
' NAO em "EstaPasta_de_trabalho". Assim nao atrapalha o codigo da fidelidade no dia de ligar.
'
' Digitou o numero na coluna AB e apertou Enter: vira "(47) 99932-1202".
' Pode digitar de qualquer jeito (com ou sem espaco, traco, parenteses, 55 ou o 9).
' Celular sem o 9 ganha o 9. Fixo (3333-4444) fica "(47) 3333-4444".
' Numero sem DDD ou incompleto fica como esta. Nao manda nada para a internet.
' ==========================================================================================
Private Sub Worksheet_Change(ByVal Target As Range)
    Dim area As Range, c As Range, p As String
    On Error GoTo Fim
    Set area = Intersect(Target, Me.Columns("AB"))
    If area Is Nothing Then Exit Sub
    If area.Cells.Count > 2000 Then Exit Sub
    Application.EnableEvents = False
    For Each c In area.Cells
        If c.Row > 1 And Not c.HasFormula Then
            p = ZapPadrao(ZapNumeros(c.Value))
            If p <> "" And Trim(CStr(c.Value)) <> p Then c.Value = "'" & p
        End If
    Next c
Fim:
    Application.EnableEvents = True
End Sub

' So os numeros, sem o 55; celular antigo sem o 9 ganha o 9. Invalido = "".
Private Function ZapNumeros(ByVal v As Variant) As String
    Dim s As String, d As String, i As Long, ch As String
    If IsError(v) Then Exit Function
    s = CStr(v)
    For i = 1 To Len(s)
        ch = Mid(s, i, 1)
        If ch >= "0" And ch <= "9" Then d = d & ch
    Next i
    If (Len(d) = 12 Or Len(d) = 13) And Left(d, 2) = "55" Then d = Mid(d, 3)
    If Len(d) = 10 Then
        If InStr("6789", Mid(d, 3, 1)) > 0 Then d = Left(d, 2) & "9" & Mid(d, 3)
    End If
    If Len(d) = 10 Or Len(d) = 11 Then ZapNumeros = d
End Function

' "47996169383" -> "(47) 99616-9383"; "4733334444" -> "(47) 3333-4444".
Private Function ZapPadrao(ByVal n As String) As String
    If n = "" Then Exit Function
    ZapPadrao = "(" & Left(n, 2) & ") " & Mid(n, 3, Len(n) - 6) & "-" & Right(n, 4)
End Function
