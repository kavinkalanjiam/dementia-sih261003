import React, { useState, useEffect, useRef } from 'react';
import { StorageService } from '../services/storage';
import { useAuth } from '../context/AuthContext';
import { useI18n, TranslationKey } from '../i18n';
import { CareTeamService } from '../services/careTeamService';
import { FamiliarPerson, FamiliarPlace, PatientProfile } from '../types';
import {
  Users,
  MapPin,
  Plus,
  Trash2,
  Upload,
  Heart,
  Sparkles,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Image as ImageIcon,
  User,
  Info,
} from 'lucide-react';

interface FamilyPlacesProps {
  onNavigate: (page: string) => void;
}

const RELATIONSHIP_KEYS: Array<{ value: string; key: TranslationKey }> = [
  { value: 'Spouse', key: 'familyPlaces.rel.spouse' },
  { value: 'Son', key: 'familyPlaces.rel.son' },
  { value: 'Daughter', key: 'familyPlaces.rel.daughter' },
  { value: 'Grandson', key: 'familyPlaces.rel.grandson' },
  { value: 'Granddaughter', key: 'familyPlaces.rel.granddaughter' },
  { value: 'Brother', key: 'familyPlaces.rel.brother' },
  { value: 'Sister', key: 'familyPlaces.rel.sister' },
  { value: 'Caregiver', key: 'familyPlaces.rel.caregiver' },
  { value: 'Doctor', key: 'familyPlaces.rel.doctor' },
  { value: 'Friend', key: 'familyPlaces.rel.friend' },
];

const PLACE_TYPE_KEYS: TranslationKey[] = [
  'familyPlaces.place.livingRoom',
  'familyPlaces.place.bedroom',
  'familyPlaces.place.kitchen',
  'familyPlaces.place.ancestralHome',
  'familyPlaces.place.garden',
  'familyPlaces.place.park',
  'familyPlaces.place.temple',
  'familyPlaces.place.clinic',
  'familyPlaces.place.market',
];

export const FamilyPlaces: React.FC<FamilyPlacesProps> = ({ onNavigate }) => {
  const { user } = useAuth();
  const { t, languageProfile } = useI18n();

  const getRelationshipLabel = (rel: string): string => {
    const found = RELATIONSHIP_KEYS.find(
      (r) => r.value.toLowerCase() === (rel || '').trim().toLowerCase()
    );
    return found ? t(found.key) : rel;
  };

  // Active Patient Resolution
  const [patient, setPatient] = useState<PatientProfile>(() =>
    StorageService.getPatientProfile(undefined, user?.id)
  );
  const caregiverPatientIds = user?.id ? CareTeamService.getPatientsForCaregiver(user.id) : [];
  const allPatients = StorageService.getAllPatientProfiles(user?.id);
  const availablePatients = allPatients.filter(
    (p) => caregiverPatientIds.includes(p.id) || p.id === patient?.id
  );

  // Tab State: 'all' | 'family' | 'places'
  const [activeTab, setActiveTab] = useState<'all' | 'family' | 'places'>('all');

  // People & Places State
  const [people, setPeople] = useState<FamiliarPerson[]>(() =>
    StorageService.getFamiliarPeople(patient?.id)
  );
  const [places, setPlaces] = useState<FamiliarPlace[]>(() =>
    StorageService.getFamiliarPlaces(patient?.id)
  );
  const [loading, setLoading] = useState<boolean>(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Add Family Member Form State
  const [personName, setPersonName] = useState<string>('');
  const [personRelationship, setPersonRelationship] = useState<string>('Son');
  const [customRelationship, setCustomRelationship] = useState<string>('');
  const [personNotes, setPersonNotes] = useState<string>('');
  const [personPhoto, setPersonPhoto] = useState<string | null>(null);
  const [showAddPersonModal, setShowAddPersonModal] = useState<boolean>(false);
  const personFileInputRef = useRef<HTMLInputElement>(null);

  // Add Familiar Place Form State
  const [placeName, setPlaceName] = useState<string>('');
  const [placeDescription, setPlaceDescription] = useState<string>('');
  const [placePhoto, setPlacePhoto] = useState<string | null>(null);
  const [showAddPlaceModal, setShowAddPlaceModal] = useState<boolean>(false);
  const placeFileInputRef = useRef<HTMLInputElement>(null);

  // Load Data
  const loadData = async (targetPid?: string) => {
    const pid = targetPid || patient?.id;
    if (!pid) return;
    try {
      // Parallel fetch from cloud for instantaneous response
      const [cloudPeople, cloudPlaces] = await Promise.all([
        StorageService.fetchFamiliarPeopleFromCloud(pid),
        StorageService.fetchFamiliarPlacesFromCloud(pid),
      ]);
      if (cloudPeople && cloudPeople.length > 0) {
        setPeople(cloudPeople);
      }
      if (cloudPlaces && cloudPlaces.length > 0) {
        setPlaces(cloudPlaces);
      }
    } catch (e) {
      console.warn('Error loading family and places:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.id) {
      const p = StorageService.getPatientProfile(undefined, user.id);
      if (p && p.id !== patient?.id) {
        setPatient(p);
        loadData(p.id);
      }
    }
  }, [user?.id, user?.email]);

  useEffect(() => {
    loadData(patient?.id);
  }, [patient?.id]);

  // Handle Photo Uploads with Base64 Conversion
  const handlePhotoUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (val: string | null) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg(t('familyPlaces.errFileSize'));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setter(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  // Add Person Submit
  const handleAddPersonSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!personName.trim()) {
      setErrorMsg(t('familyPlaces.errPersonName'));
      return;
    }

    const finalRel =
      personRelationship === 'Other' ? customRelationship.trim() || 'Relative' : personRelationship;

    const newPerson = StorageService.addFamiliarPerson(
      {
        name: personName.trim(),
        relationship: finalRel,
        photoUrl: personPhoto || '',
        notes: personNotes.trim() || undefined,
      },
      patient?.id
    );

    setPeople((prev) => [newPerson, ...prev.filter((p) => p.id !== newPerson.id)]);
    setPersonName('');
    setPersonRelationship('Son');
    setCustomRelationship('');
    setPersonNotes('');
    setPersonPhoto(null);
    setShowAddPersonModal(false);

    setSuccessMsg(`${t('familyPlaces.addedPerson')} ${newPerson.name}`);
    setTimeout(() => setSuccessMsg(null), 4000);
  };

  // Delete Person
  const handleDeletePerson = (id: string, name: string) => {
    if (window.confirm(`${t('familyPlaces.confirmDeletePerson')} (${name})`)) {
      StorageService.deleteFamiliarPerson(id, patient?.id);
      setPeople((prev) => prev.filter((p) => p.id !== id));
      setSuccessMsg(`${t('familyPlaces.removed')} ${name}.`);
      setTimeout(() => setSuccessMsg(null), 3000);
    }
  };

  // Add Place Submit
  const handleAddPlaceSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!placeName.trim()) {
      setErrorMsg(t('familyPlaces.errPlaceName'));
      return;
    }

    const newPlace = StorageService.addFamiliarPlace(
      {
        name: placeName.trim(),
        description: placeDescription.trim() || t('familyPlaces.defaultPlaceDesc'),
        photoUrl: placePhoto || '',
      },
      patient?.id
    );

    setPlaces((prev) => [newPlace, ...prev.filter((p) => p.id !== newPlace.id)]);
    setPlaceName('');
    setPlaceDescription('');
    setPlacePhoto(null);
    setShowAddPlaceModal(false);

    setSuccessMsg(`${t('familyPlaces.addedPlace')} ${newPlace.name}`);
    setTimeout(() => setSuccessMsg(null), 4000);
  };

  // Delete Place
  const handleDeletePlace = (id: string, name: string) => {
    if (window.confirm(`${t('familyPlaces.confirmDeletePlace')} ("${name}")`)) {
      StorageService.deleteFamiliarPlace(id, patient?.id);
      setPlaces((prev) => prev.filter((p) => p.id !== id));
      setSuccessMsg(`${t('familyPlaces.removed')} "${name}".`);
      setTimeout(() => setSuccessMsg(null), 3000);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 text-[#26332F]">
      {/* ── TOP HEADER & PATIENT SELECTOR ──────────────────────── */}
      <div className="bg-[#FAF9F4] rounded-3xl p-6 sm:p-8 shadow-sm border border-[#E4DED4] flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 mb-2 flex-wrap">
            <button
              onClick={() => onNavigate('dashboard')}
              className="px-3 py-1 bg-white hover:bg-[#E4DED4]/50 text-[#176B61] text-xs font-bold rounded-full border border-[#B7D4CC] flex items-center gap-1.5 transition cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> {t('familyPlaces.backToDashboard')}
            </button>
            <span className="bg-[#DDE9D9] text-[#176B61] text-xs uppercase font-extrabold tracking-wider px-3 py-1 rounded-full border border-[#BFCFC5]">
              {t('familyPlaces.hubBadge')}
            </span>
            <span className="bg-[#DDE9D9] text-[#176B61] text-xs font-bold px-3 py-1 rounded-full border border-[#BFCFC5] flex items-center gap-1">
              {t('familyPlaces.patientPrefix')} {patient?.basicInfo?.name || t('familyPlaces.selectedPatient')}
            </span>
            <span className="bg-white text-[#176B61] text-xs font-bold px-2.5 py-1 rounded-full border border-[#B7D4CC]">
              {languageProfile.flag} {languageProfile.nativeName}
            </span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#26332F] flex items-center gap-3">
            <Heart className="w-9 h-9 text-[#176B61]" /> {t('familyPlaces.title')}
          </h1>
          <p className="text-sm text-[#66736D] mt-1.5 max-w-2xl">
            {t('familyPlaces.subtitlePart1')}{' '}
            <strong>{patient?.basicInfo?.name || t('familyPlaces.selectedPatient')}</strong>
            {t('familyPlaces.subtitlePart2')}{' '}
            <strong>{t('familyPlaces.subtitleWhoIsThis')}</strong> {t('familyPlaces.subtitleFaceGame')}{' '}
            <strong>{t('familyPlaces.subtitlePlacesGame')}</strong>{' '}
            {t('familyPlaces.subtitleGameAnd')} <strong>{t('familyPlaces.subtitleAssistant')}</strong>.
          </p>
        </div>

        {/* Quick Add Buttons */}
        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => {
              setErrorMsg(null);
              setShowAddPersonModal(true);
            }}
            className="px-4 py-2.5 bg-[#176B61] hover:bg-[#12564E] text-white font-extrabold text-sm rounded-xl transition flex items-center gap-2 shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4 text-white" /> {t('familyPlaces.addFamilyBtn')}
          </button>
          <button
            onClick={() => {
              setErrorMsg(null);
              setShowAddPlaceModal(true);
            }}
            className="px-4 py-2.5 bg-[#DCEEEF] hover:bg-[#cce5e7] text-[#176B61] font-extrabold text-sm rounded-xl transition flex items-center gap-2 border border-[#B7D4CC] shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#176B61]" /> {t('familyPlaces.addPlaceBtn')}
          </button>
        </div>
      </div>

      {/* ── NOTIFICATIONS & FEEDBACK ────────────────────────────── */}
      {successMsg && (
        <div className="bg-[#DDE9D9] text-[#176B61] px-5 py-3.5 rounded-2xl border border-[#BFCFC5] font-bold text-sm flex items-center gap-2 shadow-xs animate-fade-in">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="bg-[#F4E4C8] text-[#26332F] px-5 py-3.5 rounded-2xl border border-[#E4DED4] font-bold text-sm flex items-center gap-2 shadow-xs animate-fade-in">
          <AlertCircle className="w-5 h-5 text-[#176B61] shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* ── HOW IT WORKS CALLOUT ────────────────────────────────── */}
      <div className="bg-[#F4EBD7] border border-[#E4DED4] rounded-3xl p-5 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-10 h-10 rounded-2xl bg-white text-[#176B61] flex items-center justify-center border border-[#E4DED4] shrink-0">
            <Sparkles className="w-5 h-5 text-[#176B61]" />
          </div>
          <div>
            <h4 className="font-extrabold text-[#26332F] text-sm">
              {t('familyPlaces.calloutTitle')}
            </h4>
            <p className="text-xs text-[#66736D] mt-0.5">
              {t('familyPlaces.calloutDesc')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="bg-white text-[#176B61] text-xs font-black px-3 py-1 rounded-full border border-[#B7D4CC]">
            {people.length} {t('familyPlaces.countFamily')}
          </span>
          <span className="bg-white text-[#176B61] text-xs font-black px-3 py-1 rounded-full border border-[#B7D4CC]">
            {places.length} {t('familyPlaces.countPlaces')}
          </span>
        </div>
      </div>

      {/* ── SECTION TABS (All / Family / Places) ────────────────── */}
      <div className="flex items-center gap-2 border-b border-[#E4DED4] pb-2">
        <button
          onClick={() => setActiveTab('all')}
          className={`px-4 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
            activeTab === 'all'
              ? 'bg-[#176B61] text-white shadow-xs'
              : 'bg-white text-[#66736D] hover:bg-[#FAF9F4] border border-[#E4DED4]'
          }`}
        >
          {t('familyPlaces.tabAll')} ({people.length + places.length})
        </button>
        <button
          onClick={() => setActiveTab('family')}
          className={`px-4 py-2 rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'family'
              ? 'bg-[#176B61] text-white shadow-xs'
              : 'bg-white text-[#66736D] hover:bg-[#FAF9F4] border border-[#E4DED4]'
          }`}
        >
          <Users className="w-4 h-4" /> {t('familyPlaces.tabFamily')} ({people.length})
        </button>
        <button
          onClick={() => setActiveTab('places')}
          className={`px-4 py-2 rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'places'
              ? 'bg-[#176B61] text-white shadow-xs'
              : 'bg-white text-[#66736D] hover:bg-[#FAF9F4] border border-[#E4DED4]'
          }`}
        >
          <MapPin className="w-4 h-4" /> {t('familyPlaces.tabPlaces')} ({places.length})
        </button>
      </div>

      {/* ── 1. FAMILY MEMBERS SECTION ──────────────────────────── */}
      {(activeTab === 'all' || activeTab === 'family') && (
        <div className="bg-white p-6 rounded-3xl border border-[#E4DED4] shadow-sm space-y-6">
          <div className="flex items-center justify-between border-b border-[#E4DED4] pb-4 flex-wrap gap-2">
            <div>
              <span className="text-xs uppercase font-extrabold text-[#176B61] bg-[#DDE9D9] px-3 py-0.5 rounded-full border border-[#B7D4CC]">
                {t('familyPlaces.faceBadge')}
              </span>
              <h2 className="text-2xl font-extrabold text-[#26332F] mt-1 flex items-center gap-2">
                <Users className="w-6 h-6 text-[#176B61]" /> {t('familyPlaces.sectionFamilyTitle')} ({people.length})
              </h2>
            </div>

            <button
              onClick={() => {
                setErrorMsg(null);
                setShowAddPersonModal(true);
              }}
              className="px-4 py-2 bg-[#176B61] hover:bg-[#12564E] text-white font-extrabold text-xs rounded-xl transition flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> {t('familyPlaces.addFamilyBtn')}
            </button>
          </div>

          {people.length === 0 ? (
            <div className="p-8 bg-[#FAF9F4] border-2 border-dashed border-[#E4DED4] rounded-2xl text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-white text-[#176B61] mx-auto flex items-center justify-center border border-[#E4DED4]">
                <Users className="w-6 h-6 text-[#176B61]" />
              </div>
              <h3 className="font-extrabold text-[#26332F] text-base">{t('familyPlaces.emptyFamilyTitle')}</h3>
              <p className="text-xs text-[#66736D] max-w-md mx-auto">
                {t('familyPlaces.emptyFamilyDesc')}
              </p>
              <button
                onClick={() => setShowAddPersonModal(true)}
                className="px-4 py-2 bg-[#176B61] hover:bg-[#12564E] text-white font-extrabold text-xs rounded-xl transition cursor-pointer inline-flex items-center gap-1.5 shadow-sm"
              >
                <Plus className="w-3.5 h-3.5" /> {t('familyPlaces.addFirstFamilyBtn')}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {people.map((p) => (
                <div
                  key={p.id}
                  className="bg-[#FAF9F4] border border-[#E4DED4] rounded-2xl p-4 shadow-xs flex flex-col justify-between space-y-3 group hover:border-[#176B61] transition"
                >
                  <div className="flex items-start gap-3">
                    {p.photoUrl ? (
                      <img
                        src={p.photoUrl}
                        alt={p.name}
                        className="w-14 h-14 rounded-2xl object-cover border border-[#B7D4CC] shadow-xs shrink-0"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-2xl bg-[#DDE9D9] text-[#176B61] flex items-center justify-center font-black text-xl border border-[#B7D4CC] shrink-0">
                        {p.name.charAt(0).toUpperCase()}
                      </div>
                    )}

                    <div className="overflow-hidden">
                      <h4 className="font-black text-base text-[#26332F] truncate">{p.name}</h4>
                      <span className="inline-block bg-[#DDE9D9] text-[#176B61] text-[10px] uppercase font-black px-2 py-0.5 rounded-full border border-[#B7D4CC] mt-0.5">
                        {getRelationshipLabel(p.relationship)}
                      </span>
                    </div>
                  </div>

                  {p.notes && (
                    <div className="text-xs text-[#66736D] bg-white p-2.5 rounded-xl border border-[#E4DED4] italic">
                      "{p.notes}"
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-2 border-t border-[#E4DED4] text-xs">
                    <span className="text-[11px] text-[#66736D] font-semibold">{t('familyPlaces.activeInGames')}</span>
                    <button
                      onClick={() => handleDeletePerson(p.id, p.name)}
                      className="p-1.5 text-[#66736D] hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                      title={`${t('familyPlaces.removeTitle')} ${p.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── 2. FAMILIAR PLACES SECTION ─────────────────────────── */}
      {(activeTab === 'all' || activeTab === 'places') && (
        <div className="bg-white p-6 rounded-3xl border border-[#E4DED4] shadow-sm space-y-6">
          <div className="flex items-center justify-between border-b border-[#E4DED4] pb-4 flex-wrap gap-2">
            <div>
              <span className="text-xs uppercase font-extrabold text-[#176B61] bg-[#DCEEEF] px-3 py-0.5 rounded-full border border-[#B7D4CC]">
                {t('familyPlaces.spatialBadge')}
              </span>
              <h2 className="text-2xl font-extrabold text-[#26332F] mt-1 flex items-center gap-2">
                <MapPin className="w-6 h-6 text-[#176B61]" /> {t('familyPlaces.sectionPlacesTitle')} ({places.length})
              </h2>
            </div>

            <button
              onClick={() => {
                setErrorMsg(null);
                setShowAddPlaceModal(true);
              }}
              className="px-4 py-2 bg-[#176B61] hover:bg-[#12564E] text-white font-extrabold text-xs rounded-xl transition flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> {t('familyPlaces.addPlaceBtn')}
            </button>
          </div>

          {places.length === 0 ? (
            <div className="p-8 bg-[#FAF9F4] border-2 border-dashed border-[#E4DED4] rounded-2xl text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-white text-[#176B61] mx-auto flex items-center justify-center border border-[#E4DED4]">
                <MapPin className="w-6 h-6 text-[#176B61]" />
              </div>
              <h3 className="font-extrabold text-[#26332F] text-base">{t('familyPlaces.emptyPlacesTitle')}</h3>
              <p className="text-xs text-[#66736D] max-w-md mx-auto">
                {t('familyPlaces.emptyPlacesDesc')}
              </p>
              <button
                onClick={() => setShowAddPlaceModal(true)}
                className="px-4 py-2 bg-[#176B61] hover:bg-[#12564E] text-white font-extrabold text-xs rounded-xl transition cursor-pointer inline-flex items-center gap-1.5 shadow-sm"
              >
                <Plus className="w-3.5 h-3.5" /> {t('familyPlaces.addFirstPlaceBtn')}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {places.map((pl) => (
                <div
                  key={pl.id}
                  className="bg-[#FAF9F4] border border-[#E4DED4] rounded-2xl p-4 shadow-xs flex flex-col justify-between space-y-3 group hover:border-[#176B61] transition"
                >
                  <div>
                    {pl.photoUrl ? (
                      <img
                        src={pl.photoUrl}
                        alt={pl.name}
                        className="w-full h-32 rounded-xl object-cover border border-[#B7D4CC] shadow-xs mb-3"
                      />
                    ) : (
                      <div className="w-full h-32 rounded-xl bg-[#DCEEEF] text-[#176B61] flex flex-col items-center justify-center border border-[#B7D4CC] mb-3">
                        <MapPin className="w-8 h-8 mb-1 text-[#176B61]" />
                        <span className="text-[11px] font-bold">{t('familyPlaces.noPhotoUploaded')}</span>
                      </div>
                    )}

                    <h4 className="font-black text-base text-[#26332F]">{pl.name}</h4>
                    <p className="text-xs text-[#66736D] mt-1 line-clamp-3 leading-relaxed">
                      {pl.description}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[#E4DED4] text-xs">
                    <span className="text-[11px] text-[#66736D] font-semibold">{t('familyPlaces.activeInGames')}</span>
                    <button
                      onClick={() => handleDeletePlace(pl.id, pl.name)}
                      className="p-1.5 text-[#66736D] hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                      title={`${t('familyPlaces.removeTitle')} ${pl.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── MODAL 1: ADD FAMILY MEMBER ─────────────────────────── */}
      {showAddPersonModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-[#E4DED4] space-y-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#E4DED4] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#DDE9D9] text-[#176B61] flex items-center justify-center border border-[#B7D4CC]">
                  <Users className="w-5 h-5 text-[#176B61]" />
                </div>
                <div>
                  <h3 className="text-xl font-extrabold text-[#26332F]">{t('familyPlaces.modalAddFamilyTitle')}</h3>
                  <p className="text-xs text-[#66736D]">{t('familyPlaces.modalAddFamilySubtitle')}</p>
                </div>
              </div>
              <button
                onClick={() => setShowAddPersonModal(false)}
                className="text-[#66736D] hover:text-[#26332F] font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddPersonSubmit} className="space-y-4">
              {/* Photo Upload & Preview */}
              <div>
                <label className="block text-xs font-bold text-[#26332F] mb-1.5">
                  {t('familyPlaces.memberPhotoLabel')}
                </label>
                <div className="flex items-center gap-4">
                  {personPhoto ? (
                    <img
                      src={personPhoto}
                      alt="Preview"
                      className="w-16 h-16 rounded-2xl object-cover border-2 border-[#176B61] shadow-md shrink-0"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-2xl bg-[#FAF9F4] border-2 border-dashed border-[#DDD9D0] flex flex-col items-center justify-center text-[#66736D] shrink-0">
                      <User className="w-6 h-6 text-[#66736D]" />
                      <span className="text-[9px] font-bold mt-0.5">{t('familyPlaces.noPhoto')}</span>
                    </div>
                  )}

                  <div className="space-y-1">
                    <input
                      type="file"
                      ref={personFileInputRef}
                      accept="image/*"
                      onChange={(e) => handlePhotoUpload(e, setPersonPhoto)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => personFileInputRef.current?.click()}
                      className="px-3.5 py-2 bg-[#FAF9F4] hover:bg-[#E4DED4]/60 border border-[#E4DED4] text-[#26332F] font-bold text-xs rounded-xl flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 text-[#176B61]" />
                      {personPhoto ? t('familyPlaces.changePhoto') : t('familyPlaces.uploadFacePhoto')}
                    </button>
                    {personPhoto && (
                      <button
                        type="button"
                        onClick={() => setPersonPhoto(null)}
                        className="text-[11px] text-rose-600 font-bold hover:underline block"
                      >
                        {t('familyPlaces.removePhoto')}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Full Name */}
              <div>
                <label className="block text-xs font-bold text-[#26332F] mb-1">
                  {t('familyPlaces.fullName')} <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder={t('familyPlaces.fullNamePlaceholder')}
                  value={personName}
                  onChange={(e) => setPersonName(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#FAF9F4] border border-[#DDD9D0] rounded-xl text-xs font-semibold focus:border-[#176B61] outline-none"
                />
              </div>

              {/* Relationship */}
              <div>
                <label className="block text-xs font-bold text-[#26332F] mb-1.5">
                  {t('familyPlaces.relationshipLabel')} <span className="text-rose-500">*</span>
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {RELATIONSHIP_KEYS.map((rel) => (
                    <button
                      key={rel.value}
                      type="button"
                      onClick={() => setPersonRelationship(rel.value)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                        personRelationship === rel.value
                          ? 'bg-[#176B61] text-white shadow-xs'
                          : 'bg-[#FAF9F4] text-[#66736D] hover:bg-[#E4DED4]/60 border border-[#E4DED4]'
                      }`}
                    >
                      {t(rel.key)}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setPersonRelationship('Other')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                      personRelationship === 'Other'
                        ? 'bg-[#176B61] text-white shadow-xs'
                        : 'bg-[#FAF9F4] text-[#66736D] hover:bg-[#E4DED4]/60 border border-[#E4DED4]'
                    }`}
                  >
                    {t('familyPlaces.otherRel')}
                  </button>
                </div>

                {personRelationship === 'Other' && (
                  <input
                    type="text"
                    placeholder={t('familyPlaces.customRelPlaceholder')}
                    value={customRelationship}
                    onChange={(e) => setCustomRelationship(e.target.value)}
                    className="w-full px-4 py-2 bg-[#FAF9F4] border border-[#DDD9D0] rounded-xl text-xs font-semibold focus:border-[#176B61] outline-none"
                  />
                )}
              </div>

              {/* Memory Clue / Notes */}
              <div>
                <label className="block text-xs font-bold text-[#26332F] mb-1">
                  {t('familyPlaces.memoryHintLabel')}
                </label>
                <input
                  type="text"
                  placeholder={t('familyPlaces.memoryHintPlaceholder')}
                  value={personNotes}
                  onChange={(e) => setPersonNotes(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#FAF9F4] border border-[#DDD9D0] rounded-xl text-xs font-semibold focus:border-[#176B61] outline-none"
                />
                <span className="text-[11px] text-[#66736D] mt-1 block">
                  {t('familyPlaces.memoryHintNote')}
                </span>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E4DED4]">
                <button
                  type="button"
                  onClick={() => setShowAddPersonModal(false)}
                  className="px-4 py-2 text-[#66736D] hover:bg-[#FAF9F4] font-bold text-xs rounded-xl transition cursor-pointer"
                >
                  {t('btn.cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-[#176B61] hover:bg-[#12564E] text-white font-extrabold text-xs rounded-xl shadow-sm transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> {t('familyPlaces.saveFamilyBtn')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL 2: ADD FAMILIAR PLACE ────────────────────────── */}
      {showAddPlaceModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4 animate-fade-in">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-[#E4DED4] space-y-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#E4DED4] pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[#DCEEEF] text-[#176B61] flex items-center justify-center border border-[#B7D4CC]">
                  <MapPin className="w-5 h-5 text-[#176B61]" />
                </div>
                <div>
                  <h3 className="text-xl font-extrabold text-[#26332F]">{t('familyPlaces.modalAddPlaceTitle')}</h3>
                  <p className="text-xs text-[#66736D]">{t('familyPlaces.modalAddPlaceSubtitle')}</p>
                </div>
              </div>
              <button
                onClick={() => setShowAddPlaceModal(false)}
                className="text-[#66736D] hover:text-[#26332F] font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddPlaceSubmit} className="space-y-4">
              {/* Photo Upload & Preview */}
              <div>
                <label className="block text-xs font-bold text-[#26332F] mb-1.5">
                  {t('familyPlaces.placePhotoLabel')}
                </label>
                <div className="flex items-center gap-4">
                  {placePhoto ? (
                    <img
                      src={placePhoto}
                      alt="Preview"
                      className="w-20 h-16 rounded-2xl object-cover border-2 border-[#176B61] shadow-md shrink-0"
                    />
                  ) : (
                    <div className="w-20 h-16 rounded-2xl bg-[#FAF9F4] border-2 border-dashed border-[#DDD9D0] flex flex-col items-center justify-center text-[#66736D] shrink-0">
                      <ImageIcon className="w-6 h-6 text-[#66736D]" />
                      <span className="text-[9px] font-bold mt-0.5">{t('familyPlaces.noPhoto')}</span>
                    </div>
                  )}

                  <div className="space-y-1">
                    <input
                      type="file"
                      ref={placeFileInputRef}
                      accept="image/*"
                      onChange={(e) => handlePhotoUpload(e, setPlacePhoto)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => placeFileInputRef.current?.click()}
                      className="px-3.5 py-2 bg-[#FAF9F4] hover:bg-[#E4DED4]/60 border border-[#E4DED4] text-[#26332F] font-bold text-xs rounded-xl flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 text-[#176B61]" />
                      {placePhoto ? t('familyPlaces.changePhoto') : t('familyPlaces.uploadLocationPhoto')}
                    </button>
                    {placePhoto && (
                      <button
                        type="button"
                        onClick={() => setPlacePhoto(null)}
                        className="text-[11px] text-rose-600 font-bold hover:underline block"
                      >
                        {t('familyPlaces.removePhoto')}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Place Suggestions */}
              <div>
                <label className="block text-xs font-bold text-[#26332F] mb-1">
                  {t('familyPlaces.placeSuggestionsLabel')}
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {PLACE_TYPE_KEYS.map((key) => {
                    const suggestion = t(key);
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setPlaceName(suggestion)}
                        className="px-2.5 py-1 bg-[#FAF9F4] hover:bg-[#E4DED4]/60 text-[#26332F] border border-[#E4DED4] rounded-lg text-xs font-semibold cursor-pointer"
                      >
                        {suggestion}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Place Name */}
              <div>
                <label className="block text-xs font-bold text-[#26332F] mb-1">
                  {t('familyPlaces.placeNameLabel')} <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder={t('familyPlaces.placeNamePlaceholder')}
                  value={placeName}
                  onChange={(e) => setPlaceName(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#FAF9F4] border border-[#DDD9D0] rounded-xl text-xs font-semibold focus:border-[#176B61] outline-none"
                />
              </div>

              {/* Description & Significance */}
              <div>
                <label className="block text-xs font-bold text-[#26332F] mb-1">
                  {t('familyPlaces.placeDescLabel')}
                </label>
                <textarea
                  rows={2}
                  placeholder={t('familyPlaces.placeDescPlaceholder')}
                  value={placeDescription}
                  onChange={(e) => setPlaceDescription(e.target.value)}
                  className="w-full px-4 py-2 bg-[#FAF9F4] border border-[#DDD9D0] rounded-xl text-xs font-semibold focus:border-[#176B61] outline-none"
                />
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E4DED4]">
                <button
                  type="button"
                  onClick={() => setShowAddPlaceModal(false)}
                  className="px-4 py-2 text-[#66736D] hover:bg-[#FAF9F4] font-bold text-xs rounded-xl transition cursor-pointer"
                >
                  {t('btn.cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-[#176B61] hover:bg-[#12564E] text-white font-extrabold text-xs rounded-xl shadow-sm transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> {t('familyPlaces.savePlaceBtn')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
