# Sign the KeyBeat Windows installer with the SavicLabs self-signed certificate.
#
# The certificate is self-signed (CN=SavicLabs, code-signing EKU, 10-year
# validity). Windows therefore shows the one-time SmartScreen prompt on the
# first run of a downloaded copy; the publisher identity is consistent and the
# signature is verifiable. Trust the certificate locally to silence it:
#
#   Import-PfxCertificate -FilePath saviclabs-keybeat.pfx `
#     -CertStoreLocation Cert:\CurrentUser\Root -Password $pw
#
# Run from a developer PowerShell session on Windows:
#
#   pwsh -NoProfile -ExecutionPolicy Bypass -File scripts/sign-installer.ps1

$ErrorActionPreference = "Stop"

$cert = Get-Item Cert:\CurrentUser\My\16C50777C59BD7FF69FAAD67483F14C6241BE083
if (-not $cert) {
  $cert = New-SelfSignedCertificate -Type CodeSigningCert -Subject "CN=SavicLabs" `
    -CertStoreLocation Cert:\CurrentUser\My -NotAfter (Get-Date).AddYears(10)
}

$installer = Join-Path $PSScriptRoot "..\dist\KeyBeat-Setup-1.0.0.exe"
Set-AuthenticodeSignature -FilePath $installer -Certificate $cert `
  -TimestampServer "http://timestamp.digicert.com" | Out-Null

$sig = Get-AuthenticodeSignature $installer
Write-Host ("Signed: " + $sig.SignerCertificate.Subject)
Write-Host ("Status: " + $sig.Status)