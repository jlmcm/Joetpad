[Setup]
AppId=jlmcm.Joetpad
AppName=Joetpad
AppVersion={#AppVersion}
AppPublisher=jlmcm
AppPublisherURL=https://github.com/jlmcm/Joetpad
DefaultDirName={localappdata}\Programs\Joetpad
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
Compression=lzma2/fast
SolidCompression=yes
OutputDir=..\artifacts
OutputBaseFilename=Joetpad-Setup
SetupIconFile=..\src\Joetpad.Desktop\joetpad.ico
UninstallDisplayIcon={app}\resources\app\joetpad.ico
WizardStyle=modern
DisableProgramGroupPage=yes
CloseApplications=yes

[Tasks]
Name: "desktopicon"; Description: "Create a Joetpad shortcut on the desktop"
Name: "project"; Description: "Copy the Visual Studio project to the Joetpad folder on my desktop"; Flags: unchecked; Check: CanCopySource

[Files]
Source: "..\artifacts\Windows\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "..\artifacts\source\*"; DestDir: "{userdesktop}\Joetpad"; Tasks: project; Flags: onlyifdoesntexist recursesubdirs createallsubdirs uninsneveruninstall

[Icons]
Name: "{userprograms}\Joetpad"; Filename: "{app}\Joetpad.exe"; IconFilename: "{app}\resources\app\joetpad.ico"
Name: "{userdesktop}\Joetpad"; Filename: "{app}\Joetpad.exe"; IconFilename: "{app}\resources\app\joetpad.ico"; Tasks: desktopicon

[Run]
Filename: "{app}\Joetpad.exe"; Description: "Launch Joetpad"; Flags: nowait postinstall skipifsilent

[Code]
function CanCopySource: Boolean;
begin
  Result := not DirExists(ExpandConstant('{userdesktop}\Joetpad'));
end;
