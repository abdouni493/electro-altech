' ===========================================================================
'  create_shortcut.vbs - ElectroPro
'  Cree le raccourci "ElectroPro" sur le Bureau (et supprime l'ancien
'  raccourci Suppirette s'il existe encore).
'  Usage : cscript //nologo create_shortcut.vbs [chemin\run-electropro.bat]
' ===========================================================================
Option Explicit
Dim WshShell, fso, args, targetBat, scriptDir, desktopPath, shortcut, iconPath, oldLnk

Set WshShell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
Set args = WScript.Arguments

scriptDir = fso.GetParentFolderName(WScript.ScriptFullName)

If args.Count > 0 Then
  targetBat = args(0)
Else
  targetBat = fso.BuildPath(scriptDir, "run-electropro.bat")
End If

If Not fso.FileExists(targetBat) Then
  WScript.Echo "Cible introuvable : " & targetBat
  WScript.Quit 1
End If

desktopPath = WshShell.SpecialFolders("Desktop")

' --- Nettoyage de l'ancien raccourci ---------------------------------------
oldLnk = fso.BuildPath(desktopPath, "Suppirette.lnk")
If fso.FileExists(oldLnk) Then
  fso.DeleteFile oldLnk, True
  WScript.Echo "Ancien raccourci supprime : Suppirette.lnk"
End If

' --- Creation du nouveau raccourci -----------------------------------------
Set shortcut = WshShell.CreateShortcut(fso.BuildPath(desktopPath, "ElectroPro.lnk"))
shortcut.TargetPath = targetBat
shortcut.WorkingDirectory = fso.GetParentFolderName(targetBat)
shortcut.WindowStyle = 1
shortcut.Description = "ElectroPro - Gestion de magasin d'electromenager"

iconPath = fso.BuildPath(fso.GetParentFolderName(targetBat), "electropro.ico")
If fso.FileExists(iconPath) Then
  shortcut.IconLocation = iconPath
Else
  shortcut.IconLocation = WshShell.ExpandEnvironmentStrings("%SystemRoot%\system32\shell32.dll,3")
End If

shortcut.Save
WScript.Echo "Raccourci cree sur le Bureau : ElectroPro.lnk"
