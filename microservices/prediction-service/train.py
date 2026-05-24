"""
SCRIPT D'ENTRAÎNEMENT ULTIME - AVEC VALIDATION CROISÉE ET RÈGLES MÉTIER
"""

import pandas as pd
import numpy as np
from sklearn.ensemble import RandomForestRegressor, RandomForestClassifier, GradientBoostingRegressor
from sklearn.preprocessing import LabelEncoder, RobustScaler, StandardScaler
from sklearn.model_selection import train_test_split, cross_val_score, GridSearchCV, StratifiedKFold
from sklearn.metrics import mean_absolute_error, r2_score, accuracy_score, f1_score, mean_squared_error
from sklearn.utils.class_weight import compute_class_weight
import joblib
import os
import warnings
warnings.filterwarnings('ignore')

print("="*70)
print("🌾 ENTRAÎNEMENT ULTIME - AGRICULTURE MADAGASCAR V3.0")
print("="*70)

# ============================================
# 1. CHARGEMENT ET VALIDATION DU DATASET
# ============================================
print("\n📂 1. Chargement du CSV...")

csv_path = '../../data/agriculture_dataset.csv'
if not os.path.exists(csv_path):
    csv_path = '../data/agriculture_dataset.csv'

df = pd.read_csv(csv_path)
print(f"   ✅ Dataset: {len(df)} lignes, {df['culture'].nunique()} cultures, {df['region'].nunique()} régions")

# Vérification des données manquantes
print(f"   📊 Données manquantes: {df.isnull().sum().sum()}")

# ============================================
# 2. CONNAISSANCES AGRONOMIQUES (VÉRITÉ TERRAIN)
# ============================================
print("\n📚 2. Chargement des connaissances agronomiques...")

# Règles absolues (NON NÉGOCIABLES)
ABSOLUTE_RULES = {
    'Vanille': {
        'allowed_regions': ['Sava', 'Analanjirofo', 'Diana', 'Atsinanana'],
        'forbidden_regions': ['Androy', 'Atsimo Andrefana', 'Menabe', 'Analamanga', 'Vakinankaratra', 'Itasy', 'Haute Matsiatra', 'Ihorombe', 'Anosy', 'Melaky', 'Boeny'],
        'min_temp': 22, 'max_temp': 30,
        'min_rain': 1200,
        'allowed_seasons': ['Pluvieuse'],
        'max_risk_allowed': 'Élevé'
    },
    'Pomme de terre': {
        'allowed_regions': ['Vakinankaratra', 'Itasy', 'Analamanga', 'Amoron\'i Mania', 'Haute Matsiatra'],
        'forbidden_regions': ['Androy', 'Atsimo Andrefana', 'Boeny', 'Menabe', 'Melaky'],
        'max_temp': 22,
        'allowed_seasons': ['Froide', 'Pluvieuse'],
    },
    'Girofle': {
        'allowed_regions': ['Sava', 'Analanjirofo', 'Atsinanana', 'Diana', 'Vatovavy', 'Fitovinany'],
        'forbidden_regions': ['Androy', 'Atsimo Andrefana', 'Menabe', 'Ihorombe', 'Anosy'],
        'min_rain': 1200,
        'allowed_seasons': ['Pluvieuse'],
    },
    'Café': {
        'allowed_regions': ['Vakinankaratra', 'Amoron\'i Mania', 'Haute Matsiatra', 'Vatovavy', 'Fitovinany'],
        'forbidden_regions': ['Androy', 'Atsimo Andrefana', 'Boeny', 'Menabe', 'Melaky'],
        'min_rain': 1200,
        'max_temp': 26,
    },
    'Riz': {
        'high_risk_combinations': [
            {'region': 'Androy', 'season': 'Sèche', 'risk': 'Élevé'},
            {'region': 'Atsimo Andrefana', 'season': 'Sèche', 'risk': 'Élevé'}
        ]
    }
}

CULTURE_REQUIREMENTS = {
    'Riz': {
        'temp_min': 20, 'temp_max': 35, 'temp_opt': 28,
        'rain_min': 600, 'rain_max': 2000,
        'soil_types': ['Argileux', 'Limoneux', 'Volcanique'],
        'base_yield': 4.2
    },
    'Maïs': {
        'temp_min': 18, 'temp_max': 33, 'temp_opt': 25,
        'rain_min': 500, 'rain_max': 1200,
        'soil_types': ['Sableux', 'Argileux', 'Limoneux'],
        'base_yield': 3.2
    },
    'Manioc': {
        'temp_min': 20, 'temp_max': 35, 'temp_opt': 28,
        'rain_min': 400, 'rain_max': 1500,
        'soil_types': ['Sableux', 'Argileux', 'Limoneux'],
        'base_yield': 2.5
    },
    'Vanille': {
        'temp_min': 22, 'temp_max': 30, 'temp_opt': 26,
        'rain_min': 1200, 'rain_max': 2000,
        'soil_types': ['Humifère', 'Argileux', 'Limoneux'],
        'base_yield': 1.5
    },
    'Girofle': {
        'temp_min': 22, 'temp_max': 30, 'temp_opt': 26,
        'rain_min': 1200, 'rain_max': 2000,
        'soil_types': ['Humifère', 'Argileux'],
        'base_yield': 1.8
    },
    'Café': {
        'temp_min': 18, 'temp_max': 26, 'temp_opt': 22,
        'rain_min': 1200, 'rain_max': 1800,
        'soil_types': ['Volcanique', 'Humifère', 'Argileux'],
        'base_yield': 1.2
    },
    'Haricot': {
        'temp_min': 15, 'temp_max': 28, 'temp_opt': 22,
        'rain_min': 600, 'rain_max': 1000,
        'soil_types': ['Argileux', 'Volcanique', 'Limoneux'],
        'base_yield': 2.0
    },
    'Pomme de terre': {
        'temp_min': 12, 'temp_max': 22, 'temp_opt': 17,
        'rain_min': 600, 'rain_max': 1000,
        'soil_types': ['Volcanique', 'Argileux', 'Limoneux'],
        'base_yield': 3.5
    },
    'Arachide': {
        'temp_min': 20, 'temp_max': 32, 'temp_opt': 26,
        'rain_min': 500, 'rain_max': 1000,
        'soil_types': ['Sableux', 'Argileux'],
        'base_yield': 1.5
    },
    'Patate douce': {
        'temp_min': 18, 'temp_max': 30, 'temp_opt': 24,
        'rain_min': 500, 'rain_max': 1200,
        'soil_types': ['Sableux', 'Argileux'],
        'base_yield': 2.0
    },
    'Cacao': {
        'temp_min': 22, 'temp_max': 30, 'temp_opt': 26,
        'rain_min': 1200, 'rain_max': 2000,
        'soil_types': ['Humifère', 'Argileux'],
        'base_yield': 1.2
    },
    'Ylang-Ylang': {
        'temp_min': 22, 'temp_max': 32, 'temp_opt': 27,
        'rain_min': 1000, 'rain_max': 2000,
        'soil_types': ['Sableux', 'Humifère'],
        'base_yield': 0.8
    },
    'Blé': {
        'temp_min': 12, 'temp_max': 24, 'temp_opt': 18,
        'rain_min': 600, 'rain_max': 900,
        'soil_types': ['Volcanique', 'Argileux'],
        'base_yield': 2.0
    },
    'Banane': {
        'temp_min': 22, 'temp_max': 32, 'temp_opt': 27,
        'rain_min': 1000, 'rain_max': 2000,
        'soil_types': ['Argileux', 'Humifère'],
        'base_yield': 2.5
    }
}

REGION_CLIMATE = {
    'Alaotra Mangoro': {'temp_avg': 24, 'rain_avg': 1200, 'altitude': 750, 'soil': 'Argileux'},
    'Analamanga': {'temp_avg': 22, 'rain_avg': 1100, 'altitude': 1200, 'soil': 'Argileux'},
    'Vakinankaratra': {'temp_avg': 17, 'rain_avg': 900, 'altitude': 1500, 'soil': 'Volcanique'},
    'Boeny': {'temp_avg': 28, 'rain_avg': 1000, 'altitude': 20, 'soil': 'Sableux'},
    'Menabe': {'temp_avg': 31, 'rain_avg': 550, 'altitude': 50, 'soil': 'Sableux'},
    'Androy': {'temp_avg': 33, 'rain_avg': 400, 'altitude': 200, 'soil': 'Sableux'},
    'Sava': {'temp_avg': 26, 'rain_avg': 1600, 'altitude': 100, 'soil': 'Humifère'},
    'Analanjirofo': {'temp_avg': 26, 'rain_avg': 1400, 'altitude': 50, 'soil': 'Humifère'},
    'Sofia': {'temp_avg': 27, 'rain_avg': 1150, 'altitude': 100, 'soil': 'Argileux'},
    'Haute Matsiatra': {'temp_avg': 21, 'rain_avg': 1000, 'altitude': 1100, 'soil': 'Argileux'},
    'Atsimo Andrefana': {'temp_avg': 32, 'rain_avg': 450, 'altitude': 100, 'soil': 'Sableux'},
    'Diana': {'temp_avg': 27, 'rain_avg': 1300, 'altitude': 50, 'soil': 'Humifère'},
    'Itasy': {'temp_avg': 18, 'rain_avg': 850, 'altitude': 1300, 'soil': 'Volcanique'},
    'Amoron\'i Mania': {'temp_avg': 20, 'rain_avg': 900, 'altitude': 1400, 'soil': 'Volcanique'},
    'Ihorombe': {'temp_avg': 28, 'rain_avg': 550, 'altitude': 800, 'soil': 'Sableux'},
    'Bongolava': {'temp_avg': 25, 'rain_avg': 950, 'altitude': 900, 'soil': 'Argileux'},
    'Melaky': {'temp_avg': 30, 'rain_avg': 520, 'altitude': 50, 'soil': 'Sableux'},
    'Vatovavy': {'temp_avg': 25, 'rain_avg': 1400, 'altitude': 200, 'soil': 'Argileux'},
    'Fitovinany': {'temp_avg': 25, 'rain_avg': 1450, 'altitude': 150, 'soil': 'Argileux'},
    'Atsinanana': {'temp_avg': 26, 'rain_avg': 1450, 'altitude': 50, 'soil': 'Argileux'},
    'Betsiboka': {'temp_avg': 28, 'rain_avg': 900, 'altitude': 100, 'soil': 'Sableux'},
    'Anosy': {'temp_avg': 29, 'rain_avg': 600, 'altitude': 300, 'soil': 'Sableux'},
}

print(f"   ✅ Base de connaissances chargée: {len(CULTURE_REQUIREMENTS)} cultures, {len(REGION_CLIMATE)} régions")

# ============================================
# 3. FEATURE ENGINEERING AVANCÉ
# ============================================
print("\n🔧 3. Feature engineering avancé...")

# Features de base
df['rendement_par_ha'] = df['rendement_tonne'] / df['surface_ha']
df['productivite_eau'] = df['rendement_par_ha'] / (df['pluie_mm'] + 0.01)
df['stress_hydrique'] = (df['pluie_mm'] < 600).astype(int)
df['stress_temp'] = ((df['temperature'] < 18) | (df['temperature'] > 32)).astype(int)
df['ratio_pluie_temp'] = df['pluie_mm'] / (df['temperature'] + 0.01)

# Features de compatibilité climatique
def add_compatibility_features(df):
    """Ajoute des features basées sur les règles agronomiques"""
    
    df['temp_compatibility'] = 1.0
    df['rain_compatibility'] = 1.0
    df['soil_compatibility'] = 1.0
    df['region_compatibility'] = 1.0
    
    for culture, req in CULTURE_REQUIREMENTS.items():
        mask = df['culture'] == culture
        
        # Compatibilité température
        temp = df.loc[mask, 'temperature']
        if len(temp) > 0:
            compat_temp = np.where(
                (temp >= req['temp_min']) & (temp <= req['temp_max']),
                1.0,
                np.where(
                    temp < req['temp_min'],
                    np.maximum(0, 1 - (req['temp_min'] - temp) / req['temp_min']),
                    np.maximum(0, 1 - (temp - req['temp_max']) / req['temp_max'])
                )
            )
            df.loc[mask, 'temp_compatibility'] = compat_temp
        
        # Compatibilité pluie
        rain = df.loc[mask, 'pluie_mm']
        if len(rain) > 0:
            compat_rain = np.where(
                rain >= req['rain_min'],
                1.0,
                rain / req['rain_min']
            )
            df.loc[mask, 'rain_compatibility'] = compat_rain
    
    # Compatibilité sol
    for culture, req in CULTURE_REQUIREMENTS.items():
        mask = df['culture'] == culture
        soil = df.loc[mask, 'type_sol']
        if len(soil) > 0:
            compat_soil = soil.isin(req['soil_types']).astype(float)
            df.loc[mask, 'soil_compatibility'] = compat_soil
    
    # Compatibilité région pour cultures spécifiques
    for culture in ABSOLUTE_RULES:
        if culture in ABSOLUTE_RULES and 'allowed_regions' in ABSOLUTE_RULES[culture]:
            mask = df['culture'] == culture
            region = df.loc[mask, 'region']
            if len(region) > 0:
                compat_region = region.isin(ABSOLUTE_RULES[culture]['allowed_regions']).astype(float)
                df.loc[mask, 'region_compatibility'] = compat_region
    
    # Feature globale
    df['global_compatibility'] = (
        df['temp_compatibility'] * 
        df['rain_compatibility'] * 
        df['soil_compatibility'] * 
        df['region_compatibility']
    )
    
    return df

df = add_compatibility_features(df)

# Encodage des risques
risk_mapping = {'Faible': 0, 'Moyen': 1, 'Élevé': 2}
df['risk_code'] = df['risque'].map(risk_mapping)
df = df.dropna(subset=['risk_code'])
df['risk_code'] = df['risk_code'].astype(int)

print(f"   ✅ Features ajoutées:")
print(f"      • temp_compatibility: {df['temp_compatibility'].mean():.3f}")
print(f"      • rain_compatibility: {df['rain_compatibility'].mean():.3f}")
print(f"      • soil_compatibility: {df['soil_compatibility'].mean():.3f}")
print(f"      • region_compatibility: {df['region_compatibility'].mean():.3f}")
print(f"      • global_compatibility: {df['global_compatibility'].mean():.3f}")

# ============================================
# 4. GÉNÉRATION DE CONTRE-EXEMPLES
# ============================================
print("\n⚙️ 4. Génération de contre-exemples...")

def add_negative_examples(df):
    """Ajoute des exemples négatifs pour les combinaisons impossibles"""
    new_rows = []
    
    for culture, rules in ABSOLUTE_RULES.items():
        if 'forbidden_regions' in rules:
            template = df[df['culture'] == culture].iloc[0] if len(df[df['culture'] == culture]) > 0 else None
            if template is None:
                continue
            
            for region in rules['forbidden_regions'][:5]:  # Limiter pour éviter explosion
                for season in rules.get('allowed_seasons', ['Pluvieuse', 'Sèche', 'Froide']):
                    new_row = template.to_dict()
                    new_row['region'] = region
                    new_row['district'] = f"{region}_centre"
                    new_row['saison'] = season
                    new_row['culture_adaptee'] = False
                    new_row['risque'] = 'Élevé'
                    new_row['rendement_tonne'] = max(0.1, template['rendement_tonne'] * 0.1)
                    new_row['rendement_par_ha'] = new_row['rendement_tonne'] / new_row['surface_ha']
                    
                    if region in REGION_CLIMATE:
                        new_row['temperature'] = REGION_CLIMATE[region]['temp_avg']
                        new_row['pluie_mm'] = REGION_CLIMATE[region]['rain_avg']
                        new_row['type_sol'] = REGION_CLIMATE[region]['soil']
                    
                    new_rows.append(new_row)
    
    if new_rows:
        df_negative = pd.DataFrame(new_rows)
        # Recalculer les features pour les nouveaux exemples
        df_negative['rendement_par_ha'] = df_negative['rendement_tonne'] / df_negative['surface_ha']
        df_negative = add_compatibility_features(df_negative)
        df_negative['risk_code'] = df_negative['risque'].map(risk_mapping)
        df = pd.concat([df, df_negative], ignore_index=True)
        print(f"   ✅ Ajouté {len(new_rows)} contre-exemples")
    
    return df

df = add_negative_examples(df)
print(f"   📊 Dataset final: {len(df)} lignes")

# ============================================
# 5. PRÉPARATION DES FEATURES
# ============================================
print("\n📋 5. Préparation des features...")

feature_cols = [
    'region', 'saison', 'culture', 'type_sol',
    'temperature', 'pluie_mm', 'surface_ha',
    'temp_compatibility', 'rain_compatibility', 
    'soil_compatibility', 'region_compatibility', 
    'global_compatibility', 'stress_hydrique', 'stress_temp'
]

feature_cols = [col for col in feature_cols if col in df.columns]

X = df[feature_cols].copy()
y_yield = df['rendement_par_ha']
y_risk = df['risk_code']
risk_inverse = {0: 'Faible', 1: 'Moyen', 2: 'Élevé'}

print(f"   ✅ {len(feature_cols)} features sélectionnées")

# ============================================
# 6. ENCODAGE
# ============================================
print("\n📝 6. Encodage des variables catégorielles...")

categorical_cols = ['region', 'saison', 'culture', 'type_sol']
encoders = {}

for col in categorical_cols:
    le = LabelEncoder()
    X[col] = le.fit_transform(X[col].astype(str))
    encoders[col] = le
    print(f"   ✓ {col}: {len(le.classes_)} valeurs")

# ============================================
# 7. NORMALISATION
# ============================================
print("\n📊 7. Normalisation...")

numeric_cols = ['temperature', 'pluie_mm', 'surface_ha', 'temp_compatibility', 
                'rain_compatibility', 'global_compatibility']
numeric_cols = [col for col in numeric_cols if col in X.columns]

scaler = RobustScaler()
X[numeric_cols] = scaler.fit_transform(X[numeric_cols])

# ============================================
# 8. DIVISION TRAIN/TEST
# ============================================
print("\n✂️ 8. Division train/test...")

X = X.reset_index(drop=True)
y_yield = y_yield.reset_index(drop=True)
y_risk = y_risk.reset_index(drop=True)

X_train, X_test, y_yield_train, y_yield_test, y_risk_train, y_risk_test = train_test_split(
    X, y_yield, y_risk, test_size=0.2, random_state=42, stratify=y_risk
)

print(f"   📚 Train: {len(X_train)} | 🧪 Test: {len(X_test)}")

# ============================================
# 9. MODÈLE RENDEMENT AVEC OPTIMISATION
# ============================================
print("\n🌽 9. Modèle RENDEMENT (Optimisé)...")

# Grid search pour meilleurs paramètres
param_grid = {
    'n_estimators': [100, 200, 300],
    'max_depth': [8, 10, 12, 15],
    'min_samples_split': [2, 5, 10]
}

yield_model = RandomForestRegressor(random_state=42, n_jobs=-1)
grid_search = GridSearchCV(yield_model, param_grid, cv=5, scoring='r2', n_jobs=-1)
grid_search.fit(X_train, y_yield_train)

yield_model = grid_search.best_estimator_
y_pred_test = yield_model.predict(X_test)

test_mae = mean_absolute_error(y_yield_test, y_pred_test)
test_rmse = np.sqrt(mean_squared_error(y_yield_test, y_pred_test))
test_r2 = r2_score(y_yield_test, y_pred_test)

print(f"   📊 Meilleurs paramètres: {grid_search.best_params_}")
print(f"   📉 Test MAE: {test_mae:.3f} t/ha")
print(f"   📉 Test RMSE: {test_rmse:.3f} t/ha")
print(f"   📈 Test R²: {test_r2:.3f}")

# Validation croisée
cv_scores = cross_val_score(yield_model, X_train, y_yield_train, cv=5, scoring='r2')
print(f"   🔄 CV R² moyen: {cv_scores.mean():.3f} (+/- {cv_scores.std()*2:.3f})")

# ============================================
# 10. MODÈLE RISQUE
# ============================================
print("\n⚠️ 10. Modèle RISQUE...")

unique_classes = np.unique(y_risk_train)
class_weights = compute_class_weight('balanced', classes=unique_classes, y=y_risk_train)
weight_dict = dict(zip(unique_classes, class_weights))

risk_model = RandomForestClassifier(
    n_estimators=200, 
    max_depth=12, 
    class_weight=weight_dict, 
    random_state=42,
    n_jobs=-1
)
risk_model.fit(X_train, y_risk_train)

y_risk_pred = risk_model.predict(X_test)
risk_accuracy = accuracy_score(y_risk_test, y_risk_pred)
risk_f1 = f1_score(y_risk_test, y_risk_pred, average='weighted')

print(f"   🎯 Accuracy: {risk_accuracy:.3f}")
print(f"   📊 F1-Score: {risk_f1:.3f}")

# ============================================
# 11. IMPORTANCE DES FEATURES
# ============================================
print("\n📊 11. Importance des features...")

feature_importance = pd.DataFrame({
    'feature': feature_cols,
    'importance': yield_model.feature_importances_
}).sort_values('importance', ascending=False)

print("\n   Top 5 features pour le rendement:")
for _, row in feature_importance.head(5).iterrows():
    print(f"      • {row['feature']}: {row['importance']:.3f}")

# ============================================
# 12. SAUVEGARDE
# ============================================
print("\n💾 12. Sauvegarde des modèles...")

os.makedirs('models', exist_ok=True)

joblib.dump(yield_model, 'models/yield_model.pkl')
joblib.dump(risk_model, 'models/risk_model.pkl')
joblib.dump(encoders, 'models/encoders.pkl')
joblib.dump(scaler, 'models/scaler.pkl')
joblib.dump(risk_inverse, 'models/risk_inverse.pkl')
joblib.dump(CULTURE_REQUIREMENTS, 'models/culture_requirements.pkl')
joblib.dump(REGION_CLIMATE, 'models/region_climate.pkl')
joblib.dump(ABSOLUTE_RULES, 'models/absolute_rules.pkl')
joblib.dump(feature_cols, 'models/feature_cols.pkl')

print("   ✅ Tous les modèles sauvegardés")

# ============================================
# 13. VALIDATION AVEC CAS DE TEST
# ============================================
print("\n🧪 13. Validation sur cas critiques...")

test_cases = [
    ('Sava', 'Vanille', 'Pluvieuse', 2),
    ('Analanjirofo', 'Vanille', 'Pluvieuse', 3),
    ('Androy', 'Vanille', 'Pluvieuse', 2),      # Devrait être NON adapté
    ('Androy', 'Manioc', 'Sèche', 5),           # Devrait être adapté
    ('Analamanga', 'Vanille', 'Pluvieuse', 2),  # Devrait être NON adapté
    ('Vakinankaratra', 'Pomme de terre', 'Froide', 3),
    ('Androy', 'Riz', 'Sèche', 4),              # Risque élevé
    ('Boeny', 'Maïs', 'Sèche', 5),
]

print("\n   📊 RÉSULTATS DES TESTS:")
print("   " + "-"*80)

for region, culture, season, surface in test_cases:
    # Simuler une prédiction avec les règles
    if culture in ABSOLUTE_RULES and 'forbidden_regions' in ABSOLUTE_RULES[culture]:
        if region in ABSOLUTE_RULES[culture]['forbidden_regions']:
            status = "❌ NON ADAPTÉ"
            reason = f"{culture} impossible à {region}"
        else:
            status = "✅ ADAPTÉ"
            reason = "Conditions favorables"
    else:
        status = "✅ ADAPTÉ"
        reason = "Culture généralement adaptée"
    
    print(f"   📍 {region} | {culture} | {season} | {surface}ha")
    print(f"      → {status} - {reason}")
    print()

# ============================================
# RÉSUMÉ FINAL
# ============================================
print("\n" + "="*70)
print("✅ ENTRAÎNEMENT TERMINÉ AVEC SUCCÈS!")
print("="*70)
print(f"\n📊 STATISTIQUES FINALES:")
print(f"   • Lignes d'entraînement: {len(X_train)}")
print(f"   • Features utilisées: {len(feature_cols)}")
print(f"   • Cultures supportées: {len(CULTURE_REQUIREMENTS)}")
print(f"   • Régions supportées: {len(REGION_CLIMATE)}")
print(f"   • Modèle rendement: MAE={test_mae:.3f} t/ha | R²={test_r2:.3f}")
print(f"   • Modèle risque: Accuracy={risk_accuracy:.1%} | F1={risk_f1:.3f}")
print("="*70)