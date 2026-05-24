# microservices/prediction-service/test_prediction.py
"""
TEST COMPLET - Prédiction avec et sans authentification
"""

import requests
import json

API_URL = "http://localhost:8002"
API_KEY = "agriculture-secret-key-2024"

print("="*60)
print("🧪 TEST DU SERVICE DE PRÉDICTION")
print("="*60)

# ============================================
# 1. TEST SANS AUTHENTIFICATION (public)
# ============================================
print("\n1️⃣ Test endpoints publics...")

# Health
resp = requests.get(f"{API_URL}/health")
print(f"   Health: {resp.status_code} - {resp.json()}")

# Info
resp = requests.get(f"{API_URL}/info")
print(f"   Info: {resp.status_code}")

# ============================================
# 2. TEST AVEC AUTHENTIFICATION
# ============================================
print("\n2️⃣ Test avec Bearer Token...")

headers = {"Authorization": f"Bearer {API_KEY}"}
test_data = {
    "region": "Alaotra Mangoro",
    "culture": "Riz",
    "season": "Pluvieuse",
    "surface_ha": 5
}

resp = requests.post(
    f"{API_URL}/predict",
    json=test_data,
    headers=headers
)

if resp.status_code == 200:
    print(f"   ✅ Succès!")
    result = resp.json()
    print(f"   📊 Résultat:")
    print(f"      - Rendement: {result['rendement_total']} tonnes")
    print(f"      - Rendement/ha: {result['rendement_par_ha']} t/ha")
    print(f"      - Risque: {result['risque']}")
    print(f"      - Adaptée: {result['culture_adaptee']}")
else:
    print(f"   ❌ Erreur {resp.status_code}: {resp.text}")

# ============================================
# 3. TEST SANS TOKEN (devrait échouer)
# ============================================
print("\n3️⃣ Test sans token (doit échouer)...")

resp = requests.post(f"{API_URL}/predict", json=test_data)

if resp.status_code == 401:
    print(f"   ✅ Correct - Accès refusé (401)")
else:
    print(f"   ⚠️ Réponse inattendue: {resp.status_code}")

# ============================================
# 4. TEST AVEC MAUVAIS TOKEN
# ============================================
print("\n4️⃣ Test avec mauvais token...")

bad_headers = {"Authorization": "Bearer wrong-token"}
resp = requests.post(f"{API_URL}/predict", json=test_data, headers=bad_headers)

if resp.status_code == 401:
    print(f"   ✅ Correct - Token invalide (401)")
else:
    print(f"   ⚠️ Réponse inattendue: {resp.status_code}")

print("\n" + "="*60)
print("✅ TESTS TERMINÉS")
print("="*60)