param([Parameter(Mandatory=$true)][string]$TvIp)
$ErrorActionPreference = 'Stop'
if ($TvIp -notmatch '^(?:\d{1,3}\.){3}\d{1,3}$') { throw 'Enter the TV IPv4 address.' }
$IpObj = $null
if (-not [System.Net.IPAddress]::TryParse($TvIp, [ref]$IpObj) -or $IpObj.AddressFamily -ne [System.Net.Sockets.AddressFamily]::InterNetwork -or $IpObj.ToString() -ne $TvIp) { throw 'Invalid IPv4 address.' }
$Pkg = Join-Path $PSScriptRoot 'dist\community\com.tvweb.addon.compact-inputs_1.0.4_all.ipk'
if (!(Test-Path -LiteralPath $Pkg)) { throw 'IPK missing. Run python build.py --output dist/community first.' }
$Expected = (Get-Content -LiteralPath (Join-Path $PSScriptRoot 'dist\community\SHA256.txt') -Raw).Trim()
if ((Get-FileHash -LiteralPath $Pkg -Algorithm SHA256).Hash.ToLowerInvariant() -ne $Expected) { throw 'Package hash mismatch.' }
$Remote = 'root@' + $TvIp
$Temp = '/tmp/compact-inputs-' + [guid]::NewGuid().ToString('N') + '.ipk'
& scp $Pkg "${Remote}:${Temp}"
if ($LASTEXITCODE -ne 0) { throw 'Copy failed; no install attempted.' }
& ssh -T $Remote "test -x /var/lib/tvweb/tvwebctl && /var/lib/tvweb/tvwebctl install-addon '$Temp'; rc=`$?; rm -f '$Temp'; exit `$rc"
if ($LASTEXITCODE -ne 0) { throw 'Installer returned an error. Check its output; no existing patch was changed.' }
Write-Host 'Check Glasshouse Apps > Your add-ons > Compact Inputs. Test Open before remapping your Input button.'
