import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { BackHandler, Alert, Platform, ScrollView } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute, StackActions } from '@react-navigation/native';
import { PlantFormScreenNavigationProp, PlantFormScreenRouteProp } from '../types/navigation.types';
import {
  getPlant,
  getAllPlants,
  createPlant,
  updatePlant,
  savePlantImage,
  pinGrowthStage,
  unpinGrowthStage,
} from '../services/plants';
import { getFilenameFromUri } from '../lib/imageStorage';
import { syncCareTasksForPlant } from '../services/tasks';
import {
  SpaceType,
  Plant,
  PlantType,
  SunlightLevel,
  SoilType,
  WaterRequirement,
  HealthStatus,
  FertiliserType,
  PestDiseaseRecord,
  GrowthStage,
  PlantCareProfiles,
} from '../types/database.types';
import {
  calculateExpectedHarvestDate,
  getDefaultHarvestSeason,
  computeExpectedGrowthStage,
} from '../utils/plantHelpers';
import { getCoconutAgeInfo, type CoconutAgeInfo } from '../utils/coconutCare';
import { getPlantCareProfile, hasPlantCareProfile } from '../utils/plantCareDefaults';
import { useTheme } from '../theme';
import type { Theme } from '../theme/colors';
import { getLocationConfig } from '../services/locations';
import { endBedRestForNewCrop } from '../services/beds';
import { usePlantFormData } from './usePlantFormData';
import { plantFormSeeds, prefillPlantFields } from '../utils/plantFormPrefill';
import { cropFamilyFromName } from '../utils/cropFamilyFromName';
import { logger } from '../utils/logger';
import { getErrorMessage } from '../utils/errorLogging';
import type { EdgeInsets } from 'react-native-safe-area-context';
import {
  buildGeneratedPlantNameBase,
  isGeneratedPlantName,
  buildGeneratedPlantName,
} from '../utils/plantNameGenerator';
import { careScheduleErrors } from './plantFormValidation';
import type { PlantPickerItem } from '@/utils/plantPickerItems';
import {
  NOTES_MAX_LENGTH,
  sanitizeNumberText,
  type FormSectionKey,
  getFrequencyLabel,
  adjustFrequency,
} from '../utils/plantFormConstants';

// Re-export for consumers that already import from this module
export {
  NOTES_MAX_LENGTH,
  sanitizeNumberText,
  type FormSectionKey,
  getFrequencyLabel,
  adjustFrequency,
};

// ─── PlantFormStateReturn interface ──────────────────────────────────────────

export interface PlantFormStateReturn {
  plantId: string | undefined;
  theme: Theme;
  insets: EdgeInsets;
  scrollViewRef: React.RefObject<ScrollView | null>;
  isSaving: React.MutableRefObject<boolean>;

  plantCareProfiles: Partial<PlantCareProfiles>;
  locationShortNames: Record<string, string>;
  parentLocationOptions: string[];
  childLocationOptions: string[];
  plantPickerItems: PlantPickerItem[];
  varietySuggestions: string[];
  harvestSeasonOptions: string[];

  name: string;
  setName: (v: string) => void;
  plantType: PlantType;
  setPlantType: (v: PlantType) => void;
  plantVariety: string;
  setPlantVariety: (v: string) => void;
  spaceType: SpaceType;
  setSpaceType: (v: SpaceType) => void;
  location: string;
  parentLocation: string;
  setParentLocation: (v: string) => void;
  childLocation: string;
  setChildLocation: (v: string) => void;
  landmarks: string;
  setLandmarks: (v: string) => void;
  bedId: string;
  setBedId: (v: string) => void;
  bedName: string;
  setBedName: (v: string) => void;
  potSize: string;
  setPotSize: (v: string) => void;
  variety: string;
  setVariety: (v: string) => void;
  customVarietyMode: boolean;
  setCustomVarietyMode: (v: boolean) => void;
  plantingDate: string;
  setPlantingDate: (v: string) => void;
  harvestSeason: string;
  setHarvestSeason: (v: string) => void;
  notes: string;
  setNotes: (v: string) => void;
  photoUri: string | null;
  // Sunlight and water needs are read-only in the UI (no exported setters);
  // they are still set internally by profile seeding and edit-mode hydration.
  sunlight: SunlightLevel;
  waterRequirement: WaterRequirement;
  // Soil and fertiliser are profile-seeded but remain user-editable.
  soilType: SoilType;
  setSoilType: (v: SoilType) => void;
  wateringFrequency: string;
  setWateringFrequency: (v: string) => void;
  fertilisingFrequency: string;
  setFertilisingFrequency: (v: string) => void;
  preferredFertiliser: FertiliserType;
  setPreferredFertiliser: (v: FertiliserType) => void;
  mulchingUsed: boolean;
  setMulchingUsed: (v: boolean) => void;
  healthStatus: HealthStatus;
  setHealthStatus: (v: HealthStatus) => void;
  expectedHarvestDate: string;
  growthStage: GrowthStage;
  setGrowthStage: (v: GrowthStage) => void;
  /** Hard override of the derived growth stage; null = derive automatically. */
  pinnedStage: GrowthStage | null;
  setPinnedStage: (v: GrowthStage | null) => void;
  /** Read only here: the plant page starts a ratoon. */
  ratoonStartedOn: string | null;
  pruningFrequency: string;
  setPruningFrequency: (v: string) => void;
  /** Coconut only: the grower's own days between harvests. Blank = the TNAU average. */
  harvestFrequency: string;
  setHarvestFrequency: (v: string) => void;
  wateringEnabled: boolean;
  setWateringEnabled: (v: boolean) => void;
  fertilisingEnabled: boolean;
  setFertilisingEnabled: (v: boolean) => void;
  pruningEnabled: boolean;
  setPruningEnabled: (v: boolean) => void;
  coconutFrondsCount: string;
  setCoconutFrondsCount: (v: string) => void;
  nutsPerMonth: string;
  setNutsPerMonth: (v: string) => void;
  lastClimbingDate: string;
  setLastClimbingDate: (v: string) => void;
  spatheCount: string;
  setSpatheCount: (v: string) => void;
  nutFallCount: string;
  setNutFallCount: (v: string) => void;
  lastNutFallDate: string;
  setLastNutFallDate: (v: string) => void;

  loading: boolean;
  dataLoading: boolean;
  hasUnsavedChanges: boolean;
  showDiscardModal: boolean;
  setShowDiscardModal: (v: boolean) => void;
  showPhotoSourceModal: boolean;
  setShowPhotoSourceModal: (v: boolean) => void;
  showValidationErrors: boolean;
  showCustomNameInput: boolean;
  setShowCustomNameInput: (v: boolean) => void;
  autoSuggestFired: boolean;
  locationDefaultsFired: boolean;
  showPlantingDatePicker: boolean;
  setShowPlantingDatePicker: (v: boolean) => void;
  showClimbingDatePicker: boolean;
  setShowClimbingDatePicker: (v: boolean) => void;
  showNutFallDatePicker: boolean;
  setShowNutFallDatePicker: (v: boolean) => void;

  generatedPlantName: string;
  validationErrors: Record<FormSectionKey, string[]>;

  handleSave: (onSuccessOverride?: () => void) => Promise<void>;
  handleBackPress: () => void;
  handleDiscard: () => void;
  openCamera: () => Promise<void>;
  openImageLibrary: () => Promise<void>;
  pickImage: () => void;
}

/**
 * A crop planted in a resting bed ends its rest. Best effort: the plant is
 * already saved, and its bed can be reopened by hand.
 */
async function endRestOfReplantedBed(bedId: string | null | undefined): Promise<void> {
  if (!bedId) return;
  try {
    await endBedRestForNewCrop(bedId);
  } catch (error) {
    logger.warn('Failed to end the rest of a replanted bed', error as Error);
  }
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function usePlantFormState(): PlantFormStateReturn {
  const navigation = useNavigation<PlantFormScreenNavigationProp>();
  const route = useRoute<PlantFormScreenRouteProp>();
  const { plantId, prefill, returnTo } = route.params ?? {};
  // The bed wizard sets the state of its own bed when it saves.
  const replantedBedId = (plant: Plant): string | null | undefined =>
    plantId || returnTo ? null : plant.bed_id;
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  // ── Field state ────────────────────────────────────────────────────────────
  // Starting values from the bed wizard's "Create new" or a past crop's "Plant
  // again" (see `plantFormSeeds`). The nickname (name) stays empty so the app's
  // generated unique name is used, matching the normal Add-Plant flow.
  const [seeds] = useState(() => plantFormSeeds(prefill));
  const [name, setName] = useState('');
  const [loadedGeneratedName, setLoadedGeneratedName] = useState('');
  const [plantType, setPlantType] = useState<PlantType>(seeds.plantType);
  const [plantVariety, setPlantVariety] = useState(seeds.plantVariety);
  const [spaceType, setSpaceType] = useState<SpaceType>(seeds.spaceType);
  const [parentLocation, setParentLocation] = useState(seeds.parentLocation);
  const [childLocation, setChildLocation] = useState(seeds.childLocation);
  /**
   * Derived, not stored: it is a pure function of the two halves above. As
   * state it was written by an effect on every location change, costing the
   * form a second render each time. `handleSave` builds its own
   * `combinedLocation`, so nothing depends on this being a separate value.
   */
  const location = parentLocation && childLocation ? `${parentLocation} - ${childLocation}` : '';
  const [landmarks, setLandmarks] = useState(seeds.landmarks);
  const [bedId, setBedId] = useState(seeds.bedId);
  const [bedName, setBedName] = useState(seeds.bedName);
  const [potSize, setPotSize] = useState(seeds.potSize);
  const [variety, setVariety] = useState(seeds.variety);
  const [customVarietyMode, setCustomVarietyMode] = useState(false);
  const [plantingDate, setPlantingDate] = useState(seeds.plantingDate);
  const [harvestSeason, setHarvestSeason] = useState('');
  const [notes, setNotes] = useState('');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoFilename, setPhotoFilename] = useState<string | null>(null);
  const [sunlight, setSunlight] = useState<SunlightLevel>(seeds.sunlight);
  const [soilType, setSoilType] = useState<SoilType>('garden_soil');
  const [waterRequirement, setWaterRequirement] = useState<WaterRequirement>('medium');
  const [wateringFrequency, setWateringFrequency] = useState('');
  const [fertilisingFrequency, setFertilisingFrequency] = useState('');
  const [preferredFertiliser, setPreferredFertiliser] = useState<FertiliserType>('compost');
  const [mulchingUsed, setMulchingUsed] = useState(false);
  const [healthStatus, setHealthStatus] = useState<HealthStatus>('healthy');
  const [expectedHarvestDate, setExpectedHarvestDate] = useState('');
  const [pestDiseaseHistory, setPestDiseaseHistory] = useState<PestDiseaseRecord[]>([]);
  const [growthStage, setGrowthStage] = useState<GrowthStage>('seedling');
  // The user's hard override of the derived stage — mirrors plant.growth_stage_pinned.
  // null means "let the app compute the stage". Applied on save via pin/unpin.
  const [pinnedStage, setPinnedStage] = useState<GrowthStage | null>(null);
  const initialPinnedStage = useRef<GrowthStage | null>(null);
  const [ratoonStartedOn, setRatoonStartedOn] = useState<string | null>(null);
  const [pruningFrequency, setPruningFrequency] = useState('');
  const [harvestFrequency, setHarvestFrequency] = useState('');
  const [pruningNotes, setPruningNotes] = useState('');
  // Care task enable/disable toggles (Phase B)
  const [wateringEnabled, setWateringEnabled] = useState(true);
  const [fertilisingEnabled, setFertilisingEnabled] = useState(true);
  const [pruningEnabled, setPruningEnabled] = useState(true);
  const [coconutFrondsCount, setCoconutFrondsCount] = useState('');
  const [nutsPerMonth, setNutsPerMonth] = useState('');
  const [lastClimbingDate, setLastClimbingDate] = useState('');
  const [spatheCount, setSpatheCount] = useState('');
  const [nutFallCount, setNutFallCount] = useState('');
  const [lastNutFallDate, setLastNutFallDate] = useState('');
  /**
   * Derived, not stored: `getCoconutAgeInfo` returns a fresh object each call,
   * so writing it from an effect re-rendered the whole form on every change to
   * the planting date. Seeding the growth stage below still needs an effect,
   * because that field stays user-editable afterwards.
   */
  const coconutAgeInfo = useMemo<CoconutAgeInfo | null>(
    () => (plantType === 'coconut_tree' ? getCoconutAgeInfo(plantingDate, variety) : null),
    [plantType, plantingDate, variety]
  );

  // ── UI state ───────────────────────────────────────────────────────────────
  const [loading, setLoading] = useState(false);
  const [dataLoading, setDataLoading] = useState(!!plantId);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [showDiscardModal, setShowDiscardModal] = useState(false);
  const [showPhotoSourceModal, setShowPhotoSourceModal] = useState(false);
  const [showValidationErrors, setShowValidationErrors] = useState(false);
  const [showCustomNameInput, setShowCustomNameInput] = useState(false);
  const [autoSuggestFired, setAutoSuggestFired] = useState(false);
  const [locationDefaultsFired, setLocationDefaultsFired] = useState(false);
  const [showPlantingDatePicker, setShowPlantingDatePicker] = useState(false);
  const [showClimbingDatePicker, setShowClimbingDatePicker] = useState(false);
  const [showNutFallDatePicker, setShowNutFallDatePicker] = useState(false);

  // ── Refs ───────────────────────────────────────────────────────────────────
  const initialDataLoaded = useRef(false);
  const isSaving = useRef(false);
  const isDiscarding = useRef(false);
  const savedSuccessfully = useRef(false);
  const autoSuggestApplied = useRef(false);
  const locationDefaultsApplied = useRef(false);
  const scrollViewRef = useRef<ScrollView>(null);
  const formSnapshot = useRef<string>('');
  const shouldCaptureSnapshot = useRef(false);

  // ── Data hook ──────────────────────────────────────────────────────────────
  const {
    existingPlants,
    setExistingPlants,
    plantCareProfiles,
    careProfilesLoaded,
    locationShortNames,
    locationProfiles,
    parentLocationOptions,
    childLocationOptions,
    plantPickerItems,
    varietySuggestions,
    harvestSeasonOptions,
  } = usePlantFormData({
    plantType,
    plantVariety,
    parentLocation,
    childLocation,
    harvestSeason,
  });

  // ── Derived values ─────────────────────────────────────────────────────────

  const generatedPlantNameBase = useMemo(
    () =>
      buildGeneratedPlantNameBase(
        plantVariety,
        variety,
        plantingDate,
        parentLocation,
        locationShortNames[parentLocation]
      ),
    [plantVariety, variety, plantingDate, parentLocation, locationShortNames]
  );

  const generatedPlantName = useMemo(
    () =>
      buildGeneratedPlantName(generatedPlantNameBase, existingPlants, plantId, loadedGeneratedName),
    [existingPlants, generatedPlantNameBase, loadedGeneratedName, plantId]
  );

  const validationErrors = useMemo(() => {
    const errors: Record<FormSectionKey, string[]> = {
      basic: [],
      location: [],
      care: [],
      health: [],
      harvest: [],
      coconut: [],
      notesHistory: [],
      pestDisease: [],
    };
    if (!plantVariety.trim()) errors.basic.push('Please select a specific plant');
    if (!parentLocation.trim()) errors.location.push('Please select a main location');
    if (!childLocation.trim()) errors.location.push('Please select a direction/section');
    errors.care = careScheduleErrors({
      wateringEnabled,
      wateringFrequency,
      fertilisingEnabled,
      fertilisingFrequency,
      pruningEnabled,
      pruningFrequency,
    });
    if (plantType === 'coconut_tree' && harvestFrequency !== '') {
      const interval = Number.parseInt(harvestFrequency, 10);
      if (Number.isNaN(interval) || interval < 1)
        errors.coconut.push('Enter a harvest interval of 1 day or more, or leave it empty');
    }
    if (notes.length > NOTES_MAX_LENGTH)
      errors.notesHistory.push(`Notes must be ${NOTES_MAX_LENGTH} characters or less`);
    return errors;
  }, [
    plantVariety,
    parentLocation,
    childLocation,
    wateringEnabled,
    wateringFrequency,
    fertilisingEnabled,
    fertilisingFrequency,
    pruningEnabled,
    pruningFrequency,
    plantType,
    harvestFrequency,
    notes,
  ]);

  const loadPlant = async (): Promise<void> => {
    if (!plantId) return;
    try {
      const plant = await getPlant(plantId);
      if (plant) {
        let loadedShortNames = locationShortNames;
        if (Object.keys(loadedShortNames).length === 0) {
          try {
            const config = await getLocationConfig();
            loadedShortNames = config.parentLocationShortNames ?? {};
          } catch {}
        }

        const locationParts = plant.location?.split(' - ') || [];
        const existingParentLoc = locationParts.length >= 1 ? (locationParts[0] ?? '') : '';

        const richBase = buildGeneratedPlantNameBase(
          plant.plant_variety || '',
          plant.variety || '',
          plant.planting_date || undefined,
          existingParentLoc || undefined,
          loadedShortNames[existingParentLoc] || undefined
        );
        const richBaseOld = buildGeneratedPlantNameBase(
          plant.plant_variety || '',
          plant.variety || '',
          plant.planting_date || undefined,
          existingParentLoc || undefined,
          undefined
        );
        const simpleBase = buildGeneratedPlantNameBase(
          plant.plant_variety || '',
          plant.variety || ''
        );
        const generatedName = isGeneratedPlantName(plant.name, richBase)
          ? plant.name
          : isGeneratedPlantName(plant.name, richBaseOld)
            ? plant.name
            : isGeneratedPlantName(plant.name, simpleBase)
              ? plant.name
              : '';

        setName(generatedName ? '' : plant.name);
        setLoadedGeneratedName(generatedName);
        if (!generatedName && plant.name) setShowCustomNameInput(true);
        setPlantType(plant.plant_type);
        setPlantVariety(plant.plant_variety || '');
        setSpaceType(plant.space_type);
        if (locationParts.length === 2) {
          setParentLocation(locationParts[0]!);
          setChildLocation(locationParts[1]!);
        } else if (locationParts.length === 1 && locationParts[0]) {
          setParentLocation(locationParts[0]!);
          setChildLocation('');
        }

        setBedId(plant.bed_id || '');
        setBedName(plant.bed_name || '');
        setPotSize(plant.pot_size || '');
        setVariety(plant.variety || '');
        setCustomVarietyMode(false);
        setLandmarks(plant.landmarks || '');
        setPlantingDate(plant.planting_date || '');
        setHarvestSeason(plant.harvest_season || '');
        setNotes(plant.notes || '');
        setPhotoUri(plant.photo_url);
        setPhotoFilename(plant.photo_filename ?? getFilenameFromUri(plant.photo_url ?? ''));
        setSunlight(plant.sunlight || 'full_sun');
        setSoilType(plant.soil_type || 'potting_mix');
        setWaterRequirement(plant.water_requirement || 'medium');
        setWateringFrequency(plant.watering_frequency_days?.toString() || '3');
        setFertilisingFrequency(plant.fertilising_frequency_days?.toString() || '14');
        setPreferredFertiliser(plant.preferred_fertiliser || 'compost');
        setMulchingUsed(plant.mulching_used || false);
        setHealthStatus(plant.health_status || 'healthy');
        setExpectedHarvestDate(plant.expected_harvest_date || '');
        setPestDiseaseHistory(plant.pest_disease_history || []);
        setGrowthStage(plant.growth_stage || 'seedling');
        setPinnedStage(plant.growth_stage_pinned ?? null);
        setRatoonStartedOn(plant.ratoon_started_on ?? null);
        initialPinnedStage.current = plant.growth_stage_pinned ?? null;
        setPruningFrequency(plant.pruning_frequency_days?.toString() || '');
        setHarvestFrequency(plant.harvest_frequency_days?.toString() || '');
        setPruningNotes(plant.pruning_notes || '');
        setWateringEnabled(plant.watering_enabled !== false);
        setFertilisingEnabled(plant.fertilising_enabled !== false);
        setPruningEnabled(plant.pruning_enabled !== false);
        setCoconutFrondsCount(plant.coconut_fronds_count?.toString() || '');
        setNutsPerMonth(plant.nuts_per_month?.toString() || '');
        setLastClimbingDate(plant.last_climbing_date || '');
        setSpatheCount(plant.spathe_count_per_month?.toString() || '');
        setNutFallCount(plant.nut_fall_count?.toString() || '');
        setLastNutFallDate(plant.last_nut_fall_date || '');

        setTimeout(() => {
          initialDataLoaded.current = true;
        }, 500);
      }
    } catch (error: unknown) {
      Alert.alert('Error', getErrorMessage(error));
    } finally {
      setDataLoading(false);
    }
  };

  // ── Effects ────────────────────────────────────────────────────────────────

  useEffect(() => {
    if (plantId) {
      loadPlant();
    } else {
      const timeoutId = setTimeout(() => {
        initialDataLoaded.current = true;
      }, 500);
      return () => clearTimeout(timeoutId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plantId]);

  // Detect unsaved changes by comparing current values to a snapshot
  useEffect(() => {
    const current = JSON.stringify([
      name,
      plantType,
      plantVariety,
      spaceType,
      location,
      parentLocation,
      childLocation,
      landmarks,
      bedId,
      bedName,
      potSize,
      variety,
      plantingDate,
      harvestSeason,
      notes,
      photoUri,
      sunlight,
      soilType,
      waterRequirement,
      wateringFrequency,
      fertilisingFrequency,
      preferredFertiliser,
      mulchingUsed,
      healthStatus,
      expectedHarvestDate,
      pestDiseaseHistory,
      growthStage,
      pinnedStage,
      pruningFrequency,
      pruningNotes,
      wateringEnabled,
      fertilisingEnabled,
      pruningEnabled,
      harvestFrequency,
      coconutFrondsCount,
      nutsPerMonth,
      lastClimbingDate,
      spatheCount,
      nutFallCount,
      lastNutFallDate,
    ]);
    if (!initialDataLoaded.current || shouldCaptureSnapshot.current) {
      formSnapshot.current = current;
      shouldCaptureSnapshot.current = false;
      setHasUnsavedChanges(false);
      return;
    }
    setHasUnsavedChanges(current !== formSnapshot.current);
  }, [
    name,
    plantType,
    plantVariety,
    spaceType,
    location,
    parentLocation,
    childLocation,
    landmarks,
    bedId,
    bedName,
    potSize,
    variety,
    plantingDate,
    harvestSeason,
    notes,
    photoUri,
    sunlight,
    soilType,
    waterRequirement,
    wateringFrequency,
    fertilisingFrequency,
    preferredFertiliser,
    mulchingUsed,
    healthStatus,
    expectedHarvestDate,
    pestDiseaseHistory,
    growthStage,
    pinnedStage,
    pruningFrequency,
    pruningNotes,
    wateringEnabled,
    fertilisingEnabled,
    pruningEnabled,
    harvestFrequency,
    coconutFrondsCount,
    nutsPerMonth,
    lastClimbingDate,
    spatheCount,
    nutFallCount,
    lastNutFallDate,
  ]);

  // Auto-calculate expected harvest date
  useEffect(() => {
    if (!plantVariety || !plantingDate) return;
    const calculated = calculateExpectedHarvestDate(plantVariety, plantingDate, plantType, variety);
    // A palm old enough to bear has no first harvest left to expect, so its
    // stored date must go rather than turn years late.
    if (!calculated && plantType !== 'coconut_tree') return;
    setExpectedHarvestDate(calculated ?? '');
    // New plants only: on the edit form this ran after the farmer changed a
    // field and recorded that change as already saved.
    if (!plantId) shouldCaptureSnapshot.current = true;
  }, [plantVariety, plantingDate, plantType, variety, plantId]);

  // A palm's growth stage follows its age. Seeds a user-editable field, so it
  // stays an effect; `coconutAgeInfo` itself is derived above. The care
  // intervals come from the care profile below, like every other plant.
  useEffect(() => {
    if (coconutAgeInfo && !plantId) {
      setGrowthStage(coconutAgeInfo.growthStage);
      shouldCaptureSnapshot.current = true;
    }
  }, [coconutAgeInfo, plantId]);

  // Reset location defaults flag when parent location changes
  useEffect(() => {
    locationDefaultsApplied.current = false;
    setLocationDefaultsFired(false);
  }, [parentLocation]);

  // Apply location profile defaults (only for new plants, first time per location)
  useEffect(() => {
    if (plantId || !parentLocation || locationDefaultsApplied.current) return;
    const profile = locationProfiles[parentLocation];
    if (!profile) return;
    locationDefaultsApplied.current = true;
    if (profile.soilType) setSoilType(profile.soilType);
    if (profile.moistureRetention || profile.drainageQuality) {
      const retention = profile.moistureRetention;
      const drainage = profile.drainageQuality;
      let wr: WaterRequirement = 'medium';
      if (retention === 'high') wr = 'low';
      else if (retention === 'low' && (drainage === 'good' || drainage === 'excellent'))
        wr = 'high';
      else if (retention === 'low') wr = 'high';
      setWaterRequirement(wr);
    }
    setLocationDefaultsFired(true);
    shouldCaptureSnapshot.current = true;
  }, [parentLocation, locationProfiles, plantId]);

  // Reset auto-suggest flags when plant variety changes
  useEffect(() => {
    autoSuggestApplied.current = false;
    setAutoSuggestFired(false);
    setCustomVarietyMode(false);
  }, [plantVariety]);

  // Auto-suggest care defaults
  useEffect(() => {
    if (
      !plantId &&
      plantVariety &&
      careProfilesLoaded &&
      hasPlantCareProfile(plantVariety, plantType, plantCareProfiles) &&
      !autoSuggestApplied.current
    ) {
      const profile = getPlantCareProfile(plantVariety, plantType, plantCareProfiles);
      if (profile) {
        autoSuggestApplied.current = true;
        setAutoSuggestFired(true);
        // Auto-set care toggles from profile
        setWateringEnabled(profile.wateringEnabled !== false);
        setFertilisingEnabled(profile.fertilisingEnabled !== false);
        setPruningEnabled(profile.pruningEnabled !== false);
        if (profile.wateringEnabled !== false && profile.wateringFrequencyDays)
          setWateringFrequency(profile.wateringFrequencyDays.toString());
        if (profile.fertilisingEnabled !== false && profile.fertilisingFrequencyDays)
          setFertilisingFrequency(profile.fertilisingFrequencyDays.toString());
        if (profile.pruningEnabled !== false && profile.pruningFrequencyDays)
          setPruningFrequency(profile.pruningFrequencyDays.toString());
        setSunlight(profile.sunlight);
        setSoilType(profile.soilType);
        setWaterRequirement(profile.waterRequirement);
        setPreferredFertiliser(profile.preferredFertiliser);
        // A dated palm already has its stage from its age.
        if (!coconutAgeInfo) setGrowthStage(profile.initialGrowthStage);
        const defaultHarvestSeason = getDefaultHarvestSeason(plantVariety, plantType);
        if (defaultHarvestSeason) setHarvestSeason(defaultHarvestSeason);
        shouldCaptureSnapshot.current = true;
      }
    }
  }, [plantVariety, plantId, plantType, careProfilesLoaded, plantCareProfiles, coconutAgeInfo]);

  // B.4: Auto-compute growth stage from planting_date for new plants
  useEffect(() => {
    if (plantId) return; // editing — keep manual/pinned stage
    if (plantType === 'coconut_tree') return; // handled by the palm age effect
    if (!plantingDate || !plantVariety) return;
    const profile = getPlantCareProfile(plantVariety, plantType);
    if (!profile?.growthStageDurations) return;
    const result = computeExpectedGrowthStage(plantingDate, profile.growthStageDurations);
    if (result) {
      setGrowthStage(result.stage);
    }
  }, [plantId, plantType, plantingDate, plantVariety]);

  const handleBackPress = useCallback(() => {
    if (isSaving.current) return;
    if (hasUnsavedChanges) {
      setShowDiscardModal(true);
    } else {
      isDiscarding.current = true;
      navigation.goBack();
    }
  }, [hasUnsavedChanges, navigation]);

  // Back navigation — shared handler for both add and edit
  useEffect(() => {
    const backAction = (): boolean => {
      if (savedSuccessfully.current) return false;
      if (hasUnsavedChanges && !isSaving.current) {
        handleBackPress();
        return true;
      }
      return false;
    };

    const backHandler = BackHandler.addEventListener('hardwareBackPress', backAction);

    const unsubscribe = navigation.addListener('beforeRemove', (e) => {
      if (savedSuccessfully.current || isDiscarding.current) return;
      if (!hasUnsavedChanges || isSaving.current) return;
      e.preventDefault();
      handleBackPress();
    });

    return () => {
      backHandler.remove();
      unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasUnsavedChanges, navigation]);

  // ── Handlers ───────────────────────────────────────────────────────────────

  const handleDiscard = useCallback(() => {
    setShowDiscardModal(false);
    isDiscarding.current = true;
    setHasUnsavedChanges(false);
    navigation.goBack();
  }, [navigation]);

  const navigateToPlantsAfterSave = useCallback(
    (savedPlant?: Plant) => {
      // The Beds tab has this form but not the plant list, and popTo to a screen
      // the stack lacks does nothing: the form stayed open on a saved plant. Go
      // to the new plant's page there, or back to the page an edit came from.
      if (!navigation.getState().routeNames.includes('PlantsList')) {
        navigation.dispatch(
          savedPlant && !plantId
            ? StackActions.replace('PlantDetail', { plantId: savedPlant.id })
            : StackActions.pop()
        );
        return;
      }
      // popTo (not navigate) removes this PlantForm entry from the stack, so a
      // hardware back-press from the plant list lands on the previous screen
      // instead of re-entering the (internally multi-step) wizard.
      navigation.dispatch(
        StackActions.popTo(
          'PlantsList',
          {
            refresh: Date.now(),
            savedPlantId: savedPlant?.id,
            savedPlantName: savedPlant?.name,
          },
          { merge: true }
        )
      );
    },
    [navigation, plantId]
  );

  const openImageLibrary = useCallback(async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission required', 'Please allow access to your photos');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: 'images',
      allowsEditing: Platform.OS === 'ios',
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!result.canceled) {
      setPhotoUri(result.assets[0]!.uri);
      setPhotoFilename(null);
    }
  }, []);

  const openCamera = useCallback(async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission required', 'Please allow access to your camera');
      return;
    }
    try {
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: 'images',
        allowsEditing: false,
        quality: 0.8,
        cameraType: ImagePicker.CameraType.back,
      });
      if (!result.canceled) {
        setPhotoUri(result.assets[0]!.uri);
        setPhotoFilename(null);
      }
    } catch (error) {
      logger.warn('Camera launch failed', error as Error);
      Alert.alert('Camera Error', 'Failed to open camera. Please try again.');
    }
  }, []);

  const pickImage = useCallback(() => {
    setShowPhotoSourceModal(true);
  }, []);

  const handleSave = async (): Promise<void> => {
    setShowValidationErrors(true);
    const sectionOrder: FormSectionKey[] = [
      'basic',
      'location',
      'care',
      'health',
      'harvest',
      'coconut',
      'notesHistory',
    ];
    const firstErrorSection = sectionOrder.find((s) => validationErrors[s].length > 0);
    // Both flows surface errors inline under each field (PickerField errorText).
    if (firstErrorSection) return;

    if (loading || isSaving.current) return;

    setLoading(true);
    isSaving.current = true;
    setHasUnsavedChanges(false);
    try {
      const nickname = name.trim();
      let resolvedPhotoFilename = photoFilename;
      const combinedLocation = `${parentLocation.trim()} - ${childLocation.trim()}`;
      // When auto-generating a name, always number against a fresh plant list
      // (cache-backed, invalidated after each create) so back-to-back
      // creates don't collide on a stale in-memory list and produce duplicate #N.
      const plantsForNaming = nickname ? existingPlants : await getAllPlants();
      const finalPlantName =
        nickname ||
        buildGeneratedPlantName(
          generatedPlantNameBase,
          plantsForNaming,
          plantId,
          loadedGeneratedName
        );

      if (photoUri && !resolvedPhotoFilename) {
        const saved = await savePlantImage(photoUri);
        resolvedPhotoFilename = saved.filename ?? getFilenameFromUri(saved.uri);
      } else if (!photoUri) {
        resolvedPhotoFilename = null;
      }

      const plantData: Partial<Plant> = {
        name: finalPlantName,
        plant_type: plantType,
        plant_variety: plantVariety.trim() || null,
        // Rotation reads `crop_family`, and only the bed-creation wizard used to
        // set it — so every plant added from this form was invisible to the
        // family-rotation and solanaceae checks.
        crop_family: cropFamilyFromName(plantVariety.trim() || finalPlantName),
        space_type: spaceType,
        location: combinedLocation,
        bed_id: bedId.trim() || null,
        bed_name: spaceType === 'bed' ? bedName.trim() || null : null,
        ...prefillPlantFields(prefill, spaceType),
        pot_size: spaceType === 'pot' ? sanitizeNumberText(potSize) || null : null,
        variety: variety.trim() || null,
        landmarks: landmarks.trim() || null,
        planting_date: plantingDate.trim() || null,
        harvest_season: harvestSeason.trim() || null,
        notes: notes.trim() || null,
        photo_filename: resolvedPhotoFilename ?? null,
        sunlight,
        soil_type: soilType,
        water_requirement: waterRequirement,
        watering_frequency_days: parseInt(wateringFrequency, 10) || null,
        fertilising_frequency_days: parseInt(fertilisingFrequency, 10) || null,
        preferred_fertiliser: preferredFertiliser,
        mulching_used: mulchingUsed,
        health_status: healthStatus,
        expected_harvest_date: expectedHarvestDate || null,
        pest_disease_history: pestDiseaseHistory.length > 0 ? pestDiseaseHistory : null,
        growth_stage: growthStage,
        pruning_frequency_days: pruningFrequency ? parseInt(pruningFrequency, 10) : null,
        pruning_notes: pruningNotes.trim() || null,
        watering_enabled: wateringEnabled,
        fertilising_enabled: fertilisingEnabled,
        pruning_enabled: pruningEnabled,
      };

      // Force frequency to null when toggle is OFF
      if (!wateringEnabled) plantData.watering_frequency_days = null;
      if (!fertilisingEnabled) plantData.fertilising_frequency_days = null;
      if (!pruningEnabled) plantData.pruning_frequency_days = null;

      if (plantType === 'coconut_tree') {
        plantData.harvest_frequency_days = harvestFrequency
          ? Number.parseInt(harvestFrequency, 10)
          : null;
        plantData.coconut_fronds_count = coconutFrondsCount
          ? parseInt(coconutFrondsCount, 10)
          : null;
        plantData.nuts_per_month = nutsPerMonth ? parseInt(nutsPerMonth, 10) : null;
        plantData.last_climbing_date = lastClimbingDate || null;
        plantData.spathe_count_per_month = spatheCount ? parseInt(spatheCount, 10) : null;
        plantData.nut_fall_count = nutFallCount ? parseInt(nutFallCount, 10) : null;
        plantData.last_nut_fall_date = lastNutFallDate || null;
      }

      const savedPlant = plantId
        ? await updatePlant(plantId, plantData as Omit<Plant, 'id' | 'user_id' | 'created_at'>)
        : await createPlant(plantData as Omit<Plant, 'id' | 'user_id' | 'created_at'>);

      // The stage override lives in growth_stage_pinned, which updatePlant does
      // not touch — pin/unpin also append to growth_stage_history, so they must
      // be called rather than folded into the payload above.
      if (plantId && pinnedStage !== initialPinnedStage.current) {
        if (pinnedStage) {
          await pinGrowthStage(plantId, pinnedStage);
        } else {
          await unpinGrowthStage(plantId);
        }
        initialPinnedStage.current = pinnedStage;
      }

      setLoadedGeneratedName(nickname ? '' : finalPlantName);
      setExistingPlants((prev) => [...prev.filter((p) => p.id !== savedPlant.id), savedPlant]);

      // Care tasks are what drive the Today/Calendar reminders — a silent
      // failure here leaves a saved plant with no schedule and no feedback.
      // Surface it with a retry instead of only logging.
      try {
        await syncCareTasksForPlant(savedPlant);
      } catch (error) {
        logger.warn('Failed to sync care tasks', error as Error);
        Alert.alert(
          'Care tasks not created',
          'Your plant was saved, but its care schedule could not be set up. Watering and other reminders may be missing.',
          [
            {
              text: 'Retry',
              onPress: () => {
                void syncCareTasksForPlant(savedPlant).catch((retryError) => {
                  logger.warn('Retry: failed to sync care tasks', retryError as Error);
                  Alert.alert(
                    'Still could not create tasks',
                    'You can set up the care schedule later by editing the plant.'
                  );
                });
              },
            },
            { text: 'Later', style: 'cancel' },
          ]
        );
      }

      await endRestOfReplantedBed(replantedBedId(savedPlant));

      savedSuccessfully.current = true;
      if (returnTo) {
        // The bed wizard is still mounted below this form in the same stack.
        // popTo returns to that existing instance (preserving its Step 5 state)
        // and updates its params — unlike navigate, which was pushing a fresh
        // wizard on top, losing the user's in-progress bed.
        navigation.dispatch(
          StackActions.popTo('BedCreationWizard', {
            resolvedEntry: { wizardEntryId: returnTo.wizardEntryId, plantId: savedPlant.id },
          })
        );
        return;
      }
      navigateToPlantsAfterSave(savedPlant);
    } catch (error: unknown) {
      Alert.alert('Error', getErrorMessage(error));
      setHasUnsavedChanges(true);
    } finally {
      setLoading(false);
      isSaving.current = false;
    }
  };

  // ── Return ─────────────────────────────────────────────────────────────────

  return {
    plantId,
    theme,
    insets,
    scrollViewRef,
    isSaving,
    plantCareProfiles,
    locationShortNames,
    parentLocationOptions,
    childLocationOptions,
    plantPickerItems,
    varietySuggestions,
    harvestSeasonOptions,
    name,
    setName,
    plantType,
    setPlantType,
    plantVariety,
    setPlantVariety,
    spaceType,
    setSpaceType,
    location,
    parentLocation,
    setParentLocation,
    childLocation,
    setChildLocation,
    landmarks,
    setLandmarks,
    bedId,
    setBedId,
    bedName,
    setBedName,
    potSize,
    setPotSize,
    variety,
    setVariety,
    customVarietyMode,
    setCustomVarietyMode,
    plantingDate,
    setPlantingDate,
    harvestSeason,
    setHarvestSeason,
    notes,
    setNotes,
    photoUri,
    sunlight,
    waterRequirement,
    soilType,
    setSoilType,
    wateringFrequency,
    setWateringFrequency,
    fertilisingFrequency,
    setFertilisingFrequency,
    preferredFertiliser,
    setPreferredFertiliser,
    mulchingUsed,
    setMulchingUsed,
    healthStatus,
    setHealthStatus,
    expectedHarvestDate,
    growthStage,
    setGrowthStage,
    pinnedStage,
    setPinnedStage,
    ratoonStartedOn,
    pruningFrequency,
    setPruningFrequency,
    harvestFrequency,
    setHarvestFrequency,
    wateringEnabled,
    setWateringEnabled,
    fertilisingEnabled,
    setFertilisingEnabled,
    pruningEnabled,
    setPruningEnabled,
    coconutFrondsCount,
    setCoconutFrondsCount,
    nutsPerMonth,
    setNutsPerMonth,
    lastClimbingDate,
    setLastClimbingDate,
    spatheCount,
    setSpatheCount,
    nutFallCount,
    setNutFallCount,
    lastNutFallDate,
    setLastNutFallDate,
    loading,
    dataLoading,
    hasUnsavedChanges,
    showDiscardModal,
    setShowDiscardModal,
    showPhotoSourceModal,
    setShowPhotoSourceModal,
    showValidationErrors,
    showCustomNameInput,
    setShowCustomNameInput,
    autoSuggestFired,
    locationDefaultsFired,
    showPlantingDatePicker,
    setShowPlantingDatePicker,
    showClimbingDatePicker,
    setShowClimbingDatePicker,
    showNutFallDatePicker,
    setShowNutFallDatePicker,
    generatedPlantName,
    validationErrors,
    handleSave,
    handleBackPress,
    handleDiscard,
    openCamera,
    openImageLibrary,
    pickImage,
  };
}
