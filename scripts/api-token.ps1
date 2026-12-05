param(
    [string]$ApiUrl = $env:API_URL,
    [string]$Email = "user@eventflow.test",
    [string]$Password = "password"
)

if (-not $ApiUrl) { $ApiUrl = "http://localhost:8000/api" }

$payload = @{ email = $Email; password = $Password } | ConvertTo-Json
$response = Invoke-RestMethod -Uri "$ApiUrl/login" -Method Post -ContentType "application/json" -Body $payload

if (-not $response.token) {
    Write-Error "Réponse sans token depuis $ApiUrl/login"
    exit 1
}

$response.token
