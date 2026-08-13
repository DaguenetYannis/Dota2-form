'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  AgglomerativePersonalPlaystyleClusterer,
  explainAgglomerativeClustering,
  type AgglomerativeCutCandidateScore,
} from '@/application/services/personal-playstyle-clusterer';
import {
  AgglomerativeCommunityPlaystyleClusterer,
  explainCommunityPlaystyleClustering,
} from '@/application/services/community-playstyle-clusterer';
import {
  buildCollectivePlaystyleLandscapeModel,
  type CollectiveLandscapeEdge,
  type CollectiveLandscapeNode,
} from '@/application/services/playstyle-landscape-builder';
import {
  createSavedPlaystyleLabelObservations,
  suggestPlaystyleNames,
} from '@/application/services/collective-playstyle-suggestions';
import {
  cloneClusters,
  createEmptyManualPlaystyleCluster,
  markManualMembership,
  moveHeroMembership,
  recomputeClusterCentroids,
  removeHeroMembership,
} from '@/application/services/personal-playstyle-membership-editor';
import {
  mergeCollectivePersonalClusters,
  mergePlaystyleLabelObservations,
  mergePlaystyleLabels,
  personalPlaystyleClustersForCollective,
} from '@/application/services/collective-playstyle-data';
import { HeroThumbnail } from '@/components/hero-thumbnail';
import {
  CollectivePlaystyleLandscape,
  PlaystyleLandscape,
  type PlaystyleLandscapeInspection,
  type PlaystyleLandscapeCluster,
} from '@/components/visualizations/playstyle-landscape';
import {
  InspectionPath,
  type InspectionPathApi,
  type InspectionPathItem,
} from '@/components/inspection-path';
import { CollapsiblePanel } from '@/components/collapsible-panel';
import { RadarChart } from '@/components/visualizations/radar-chart';
import {
  heroMetricIds,
  isCompleteHeroEvaluation,
  isCurrentHeroEvaluation,
  isDotaPosition,
} from '@/domain/entities/player-hero-evaluation';
import type {
  CompleteHeroMetricMap,
  PersonalPlaystyleCluster,
} from '@/domain/entities/personal-playstyle-cluster';
import type { DotaPosition } from '@/domain/entities/player-hero-evaluation';
import type {
  EvaluationPosition,
  HeroMetricId,
  PlayerHeroEvaluationV2,
} from '@/domain/entities/player-hero-evaluation';
import type {
  CommunityPlaystyleRegion,
  PlaystyleLabel,
  PlaystyleLabelObservation,
} from '@/domain/entities/community-playstyle-region';
import type { Hero } from '@/domain/entities/hero';
import type { RecordPlaystyleCorrectionInput } from '@/application/use-cases/playstyle-correction-use-cases';
import { communityPlaystyleArchetypeFixture } from '@/infrastructure/repositories/community-playstyle-archetype-fixture';
import {
  collectiveLabelObservationsFixture,
  collectivePersonalPlaystyleClustersFixture,
  collectivePlaystyleLabelsFixture,
} from '@/infrastructure/repositories/community-playstyle-fixture';
import { useAppState } from '@/lib/app-state';
import { heroMetricCopy, type RadarSeries } from '@/lib/hero-metrics';

const clusterer = new AgglomerativePersonalPlaystyleClusterer();
const communityClusterer = new AgglomerativeCommunityPlaystyleClusterer();

type ProfileInspectionItem =
  | PlaystyleLandscapeInspection
  | {
      id: string;
      type: 'hero';
      heroId: string;
    };

export function PlaystyleProfile() {
  const {
    currentPlayer,
    heroEvaluations,
    heroes,
    personalPlaystyleClusters,
    communityRegionNames,
    recordPlaystyleCorrection,
    savePersonalPlaystyleClusterName,
    saveCommunityRegionName,
  } = useAppState();
  const [draftNames, setDraftNames] = useState<Record<string, string>>({});
  const [draftRegionNames, setDraftRegionNames] = useState<Record<string, string>>(
    {},
  );
  const [regionNameMessage, setRegionNameMessage] = useState<string | null>(null);
  const [savedNameOverrides, setSavedNameOverrides] = useState<
    Record<string, string | null>
  >({});
  const [savedClusterId, setSavedClusterId] = useState<string | null>(null);
  const [selectedClusterId, setSelectedClusterId] = useState<string | null>(
    null,
  );
  const [selectedCollectiveNodeId, setSelectedCollectiveNodeId] = useState<
    string | null
  >(null);
  const [personalLandscapeCollapsed, setPersonalLandscapeCollapsed] =
    useState(false);
  const [collectiveLandscapeCollapsed, setCollectiveLandscapeCollapsed] =
    useState(false);
  const [allowMultiMembership, setAllowMultiMembership] = useState(false);
  const [draftClusters, setDraftClusters] = useState<
    PersonalPlaystyleCluster[] | null
  >(null);
  const [draggedHero, setDraggedHero] = useState<{
    heroId: string;
    sourceClusterId: string;
  } | null>(null);
  const [dropTargetClusterId, setDropTargetClusterId] = useState<string | null>(
    null,
  );
  const [membershipMessage, setMembershipMessage] = useState<string | null>(
    null,
  );
  const [resolutionMessage, setResolutionMessage] = useState<string | null>(
    null,
  );
  const [draftOriginalK, setDraftOriginalK] = useState<number | null>(null);
  const [showPlaceholderCollective, setShowPlaceholderCollective] =
    useState(false);
  const [showComputedCollective, setShowComputedCollective] = useState(true);
  const [showHumanCollective, setShowHumanCollective] = useState(true);
  const [selectedK, setSelectedK] = useState<number | null>(null);
  const [draftCorrections, setDraftCorrections] = useState<
    Omit<RecordPlaystyleCorrectionInput, 'playerId'>[]
  >([]);
  const [inspectionItems, setInspectionItems] = useState<
    InspectionPathItem<ProfileInspectionItem>[]
  >([]);
  const currentPlayerId = currentPlayer?.id;

  const completeEvaluations = useMemo(() => {
    if (!currentPlayer) {
      return [];
    }
    return heroEvaluations
      .filter(isCurrentHeroEvaluation)
      .filter((item) => item.playerId === currentPlayer.id);
  }, [currentPlayer, heroEvaluations]);

  const explanation = useMemo(
    () => explainAgglomerativeClustering(completeEvaluations),
    [completeEvaluations],
  );
  const playerSavedClusters = useMemo(() => {
    if (!currentPlayer) {
      return [];
    }
    return personalPlaystyleClusters
      .filter((cluster) => cluster.playerId === currentPlayer.id)
      .sort((left, right) => left.id.localeCompare(right.id));
  }, [currentPlayer, personalPlaystyleClusters]);
  const playerSavedResolutionK =
    playerSavedClusters.length > 0 ? playerSavedClusters.length : 0;
  const recommendedK = explanation.selectedK;
  const defaultK = playerSavedResolutionK || recommendedK;
  const candidateMaxK = explanation.candidates.at(-1)?.k ?? 0;
  const maxK = Math.max(
    candidateMaxK,
    draftClusters?.length ?? 0,
    playerSavedResolutionK,
  );

  useEffect(() => {
    if (defaultK === 0) {
      setSelectedK(null);
      return;
    }
    setSelectedK((current) => {
      if (current === null || current > maxK) {
        return defaultK;
      }
      return current;
    });
  }, [defaultK, maxK]);

  const activeK = selectedK ?? recommendedK;
  const recommendedRanks = useMemo(
    () => rankRecommendedCandidates(explanation.candidates, recommendedK),
    [explanation.candidates, recommendedK],
  );
  const computedClusters = useMemo(() => {
    if (!currentPlayer || activeK === 0) {
      return [];
    }
    return clusterer.clusterAtResolution(
      completeEvaluations,
      personalPlaystyleClusters,
      activeK,
    ).map((cluster) => ({
      ...cluster,
      membershipSource: 'computed' as const,
      provenance: 'computed' as const,
      sourceConfigurationId: `computed-${currentPlayer.id}-${activeK}`,
    }));
  }, [activeK, completeEvaluations, currentPlayer, personalPlaystyleClusters]);
  const activeManualSavedClusters = useMemo(
    () =>
      playerSavedClusters.length === activeK
        ? recomputeClusterCentroids(
            markSavedPlayerConfiguration(playerSavedClusters),
            completeEvaluations,
          )
        : [],
    [activeK, completeEvaluations, playerSavedClusters],
  );
  const baseClusters = useMemo(
    () =>
      activeManualSavedClusters.length > 0
        ? activeManualSavedClusters
        : computedClusters,
    [activeManualSavedClusters, computedClusters],
  );
  const clusters = useMemo(
    () =>
      applySavedNameOverrides(
        draftClusters ?? baseClusters,
        savedNameOverrides,
      ),
    [baseClusters, draftClusters, savedNameOverrides],
  );
  const isActiveResolutionLocked =
    clusters.length > 0 &&
    playerSavedClusters.length === activeK &&
    clusters.every((cluster) =>
      playerSavedClusters.some((saved) => saved.id === cluster.id),
    );
  const landscapeClusters = useMemo(
    () => toLandscapeClusters(clusters, heroes),
    [clusters, heroes],
  );
  const persistedCollectiveClusters = useMemo(
    () => personalPlaystyleClustersForCollective(personalPlaystyleClusters),
    [personalPlaystyleClusters],
  );
  const savedCollectiveObservations = useMemo(
    () => persistedCollectiveClusters.map(toHumanCollectiveObservation),
    [persistedCollectiveClusters],
  );
  const savedLabelData = useMemo(
    () => createSavedPlaystyleLabelObservations(savedCollectiveObservations),
    [savedCollectiveObservations],
  );
  const collectiveLabels = useMemo(
    () => mergePlaystyleLabels(collectivePlaystyleLabelsFixture, savedLabelData.labels),
    [savedLabelData.labels],
  );
  const collectiveLabelObservations = useMemo(
    () =>
      mergePlaystyleLabelObservations(
        collectiveLabelObservationsFixture,
        savedLabelData.observations,
      ),
    [savedLabelData.observations],
  );
  const computedCollectiveObservations = useMemo(
    () => computedClusters.map(toComputedCollectiveObservation),
    [computedClusters],
  );
  const collectiveStructureInputs = useMemo(
    () =>
      mergeCollectivePersonalClusters(
        computedCollectiveObservations,
        savedCollectiveObservations,
      ),
    [computedCollectiveObservations, savedCollectiveObservations],
  );
  const collectiveExplanation = useMemo(
    () => explainCommunityPlaystyleClustering(collectiveStructureInputs),
    [collectiveStructureInputs],
  );
  const collectiveRecommendedK = collectiveExplanation.selectedK;
  const collectiveReferenceRegions = useMemo(
    () =>
      collectiveRecommendedK > 0
        ? communityClusterer.clusterAtResolution(
            collectiveStructureInputs,
            [],
            collectiveRecommendedK,
          )
        : [],
    [collectiveRecommendedK, collectiveStructureInputs],
  );
  const visibleCollectiveObservations = useMemo(
    () => [
      ...(showComputedCollective ? computedCollectiveObservations : []),
      ...(showHumanCollective ? savedCollectiveObservations : []),
      ...(showPlaceholderCollective ? collectivePersonalPlaystyleClustersFixture : []),
    ],
    [
      computedCollectiveObservations,
      savedCollectiveObservations,
      showComputedCollective,
      showHumanCollective,
      showPlaceholderCollective,
    ],
  );
  const collectiveRegions = useMemo(
    () =>
      collectiveReferenceRegions.filter((region) =>
        isCollectiveRegionVisible(region, {
          placeholder: showPlaceholderCollective,
          appComputed: showComputedCollective,
          human: showHumanCollective,
        }),
      ),
    [
      collectiveReferenceRegions,
      showComputedCollective,
      showHumanCollective,
      showPlaceholderCollective,
    ],
  );
  const collectiveLandscape = useMemo(() => {
    return buildCollectivePlaystyleLandscapeModel({
      regions: collectiveRegions,
      frameRegions: collectiveReferenceRegions,
      personalClusters: clusters,
      observationClusters: visibleCollectiveObservations,
      labels: collectiveLabels,
      labelObservations: collectiveLabelObservations,
      regionNames: communityRegionNames,
      currentPlayerId,
    });
  }, [
    clusters,
    collectiveLabelObservations,
    collectiveLabels,
    collectiveReferenceRegions,
    collectiveRegions,
    communityRegionNames,
    currentPlayerId,
    visibleCollectiveObservations,
  ]);

  useEffect(() => {
    if (
      selectedClusterId &&
      !clusters.some((cluster) => cluster.id === selectedClusterId)
    ) {
      setSelectedClusterId(null);
    }
  }, [clusters, selectedClusterId]);

  useEffect(() => {
    if (
      selectedCollectiveNodeId &&
      !collectiveLandscape.nodes.some(
        (node) => node.id === selectedCollectiveNodeId,
      )
    ) {
      setSelectedCollectiveNodeId(null);
    }
  }, [collectiveLandscape.nodes, selectedCollectiveNodeId]);

  const selectedCommunityRegion = useMemo(
    () =>
      collectiveLandscape.nodes.find(
        (node) =>
          node.id === selectedCollectiveNodeId &&
          node.type === 'community-region',
      ),
    [collectiveLandscape.nodes, selectedCollectiveNodeId],
  );

  async function handleSave(cluster: PersonalPlaystyleCluster) {
    const name = draftNames[cluster.id] ?? cluster.name ?? '';
    const saved = await savePersonalPlaystyleClusterName(
      cluster,
      name,
    );
    if (saved) {
      const savedName = name.trim() || null;
      setSavedNameOverrides((current) => ({
        ...current,
        [cluster.id]: savedName,
      }));
      setDraftClusters((current) =>
        current
          ? current.map((item) =>
              item.id === cluster.id ? { ...item, name: savedName } : item,
            )
          : current,
      );
      setSavedClusterId(cluster.id);
    }
  }

  async function handleLockResolution() {
    if (clusters.length === 0) {
      return;
    }
    if (clusters.some((cluster) => cluster.heroIds.length === 0)) {
      setResolutionMessage('Cannot lock a resolution with an empty playstyle.');
      return;
    }
    for (const cluster of clusters) {
      await savePersonalPlaystyleClusterName(
        {
          ...cluster,
          membershipSource: cluster.membershipSource ?? 'computed',
          provenance: cluster.provenance ?? 'computed',
          sourceConfigurationId:
            cluster.sourceConfigurationId ??
            `locked-${cluster.playerId}-${clusters.length}`,
        },
        draftNames[cluster.id] ?? cluster.name ?? '',
      );
    }
    setSelectedK(clusters.length);
    setResolutionMessage(
      `${clusters.length} playstyle${clusters.length > 1 ? 's' : ''} locked.`,
    );
  }

  async function handleSaveCommunityRegionName(regionId: string) {
    const node = collectiveLandscape.nodes.find((item) => item.id === regionId);
    const name = draftRegionNames[regionId] ?? node?.label ?? '';
    const saved = await saveCommunityRegionName(regionId, name);
    if (saved) {
      setDraftRegionNames((current) => ({
        ...current,
        [regionId]: name.trim(),
      }));
      setRegionNameMessage('Nom de région enregistré.');
    }
  }

  function handleDropHero(targetClusterId: string) {
    if (!draggedHero) {
      return;
    }
    const result = moveHeroMembership({
      clusters: draftClusters ?? cloneClusters(clusters),
      heroId: draggedHero.heroId,
      sourceClusterId: draggedHero.sourceClusterId,
      targetClusterId,
      mode: allowMultiMembership ? 'multi' : 'exclusive',
      evaluations: completeEvaluations,
    });
    setDraggedHero(null);
    setDropTargetClusterId(null);
    if (result.error) {
      setMembershipMessage(result.error);
      return;
    }
    if (result.changed) {
      if (!draftClusters) {
        setDraftOriginalK(activeK);
      }
      setDraftClusters(result.clusters);
      setDraftCorrections((current) => [
        ...current,
        {
          action: allowMultiMembership ? 'add-membership' : 'move',
          heroId: draggedHero.heroId,
          fromClusterId: draggedHero.sourceClusterId,
          toClusterId: targetClusterId,
          position: positionForHero(draggedHero.heroId, completeEvaluations),
        },
      ]);
      setMembershipMessage('Changement en attente.');
    }
  }

  function handleRemoveMembership(clusterId: string, heroId: string) {
    const result = removeHeroMembership({
      clusters: draftClusters ?? cloneClusters(clusters),
      clusterId,
      heroId,
      evaluations: completeEvaluations,
    });
    if (result.error) {
      setMembershipMessage(result.error);
      return;
    }
    if (result.changed) {
      if (!draftClusters) {
        setDraftOriginalK(activeK);
      }
      setDraftClusters(result.clusters);
      setDraftCorrections((current) => [
        ...current,
        {
          action: 'remove-membership',
          heroId,
          fromClusterId: clusterId,
          position: positionForHero(heroId, completeEvaluations),
        },
      ]);
      setMembershipMessage('Changement en attente.');
    }
  }

  async function handleSaveMembershipChanges() {
    if (!draftClusters) {
      return;
    }
    if (draftClusters.some((cluster) => cluster.heroIds.length === 0)) {
      setMembershipMessage('Impossible de sauvegarder un playstyle vide.');
      return;
    }
    const unnamedManualCluster = draftClusters.find(
      (cluster) => cluster.provenance === 'manual' && !draftNameFor(cluster).trim(),
    );
    if (unnamedManualCluster) {
      setMembershipMessage('Nomme le playstyle manuel avant de sauvegarder.');
      return;
    }
    const manualClusters = markManualMembership(draftClusters);
    for (const cluster of manualClusters) {
      const name = draftNames[cluster.id] ?? cluster.name ?? '';
      await savePersonalPlaystyleClusterName(cluster, name);
    }
    for (const correction of draftCorrections) {
      await recordPlaystyleCorrection(correction);
    }
    setDraftClusters(null);
    setDraftCorrections([]);
    setDraftOriginalK(null);
    setSelectedK(manualClusters.length);
    setMembershipMessage('Memberships enregistrés.');
  }

  function handleAddManualPlaystyle() {
    if (!currentPlayer) {
      return;
    }
    const currentClusters = draftClusters ?? cloneClusters(clusters);
    if (!draftClusters) {
      setDraftOriginalK(activeK);
    }
    const manualCluster = createEmptyManualPlaystyleCluster({
      id: createManualClusterId(currentPlayer.id, currentClusters),
      playerId: currentPlayer.id,
      centroid: emptyCentroid(),
    });
    const next = [...currentClusters, manualCluster];
    setDraftClusters(next);
    setDraftCorrections((current) => [
      ...current,
      {
        action: 'create-cluster',
        toClusterId: manualCluster.id,
      },
    ]);
    setSelectedK(next.length);
    setMembershipMessage('Playstyle manuel en attente. Dépose des héros dedans.');
  }

  function handleCancelMembershipChanges() {
    setDraftClusters(null);
    setDraftCorrections([]);
    setSelectedK(draftOriginalK);
    setDraftOriginalK(null);
    setDraftNames({});
    setMembershipMessage('Changements annulés.');
  }

  function draftNameFor(cluster: PersonalPlaystyleCluster): string {
    return draftNames[cluster.id] ?? cluster.name ?? '';
  }

  if (!currentPlayer) {
    return null;
  }

  return (
    <section className="grid gap-5">
      <div>
        <h2 className="text-2xl font-bold text-[var(--text-primary)]">
          Your playstyles
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-[var(--text-secondary)]">
          Calculé depuis tes héros complètement évalués. Les noms restent des
          labels personnels, pas des catégories objectives.
        </p>
      </div>

      {clusters.length === 0 ? (
        <p className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-4 text-sm text-[var(--text-secondary)]">
          Complète au moins une évaluation de héros dans ton Hero Pool pour
          générer ton profil de playstyle.
        </p>
      ) : (
        <InspectionPath
          items={inspectionItems}
          onItemsChange={setInspectionItems}
          renderItem={(item, level, inspectionApi) =>
            renderInspectionPanel({
              item,
              level,
              inspectionApi,
              clusters,
              collectiveNodes: collectiveLandscape.nodes,
              heroes,
              evaluations: completeEvaluations,
              collectiveInputs: visibleCollectiveObservations,
              collectiveLabels,
              collectiveLabelObservations,
              collectiveEdges: collectiveLandscape.edges,
            })
          }
        >
          {(inspectionApi) => (
        <>
          <PlaystyleResolutionControl
            activeK={activeK}
            candidates={explanation.candidates}
            maxK={maxK}
            recommendedK={recommendedK}
            recommendedRanks={recommendedRanks}
            locked={isActiveResolutionLocked}
            message={resolutionMessage}
            onChange={(value) => {
              setResolutionMessage(null);
              setSelectedK(value);
            }}
            onLock={handleLockResolution}
          />
          <CollapsiblePanel title="Manual playstyle editing" headingLevel={3}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                <input
                  checked={allowMultiMembership}
                  type="checkbox"
                  onChange={(event) =>
                    setAllowMultiMembership(event.target.checked)
                  }
                />
                Allow heroes in multiple playstyles
              </label>
              <div className="flex flex-wrap gap-2">
                <button
                  aria-label="Add manual playstyle"
                  className="min-h-9 rounded-md border border-[var(--border)] px-3 text-sm font-semibold text-[var(--text-primary)]"
                  type="button"
                  onClick={handleAddManualPlaystyle}
                >
                  +
                </button>
                <button
                  className="min-h-9 rounded-md border border-[var(--border)] px-3 text-sm font-semibold text-[var(--text-primary)] disabled:opacity-50"
                  disabled={!draftClusters}
                  type="button"
                  onClick={handleCancelMembershipChanges}
                >
                  Cancel/reset changes
                </button>
                <button
                  className="min-h-9 rounded-md bg-[var(--accent)] px-3 text-sm font-semibold text-white disabled:opacity-50"
                  disabled={!draftClusters}
                  type="button"
                  onClick={handleSaveMembershipChanges}
                >
                  Save changes
                </button>
              </div>
            </div>
            {membershipMessage ? (
              <p className="text-sm text-[var(--text-secondary)]">
                {membershipMessage}
              </p>
            ) : null}
          </CollapsiblePanel>
          <div className="grid gap-4 lg:grid-cols-2">
            {clusters.map((cluster, index) => {
              const suggestions = suggestPlaystyleNames({
                cluster,
                regions: collectiveRegions,
                labels: collectiveLabels,
                labelObservations: collectiveLabelObservations,
                fixtureArchetypes: communityPlaystyleArchetypeFixture,
              });
              const draftName = draftNames[cluster.id] ?? cluster.name ?? '';
              const selected = selectedClusterId === cluster.id;
              return (
                <article
                  key={cluster.id}
                  aria-label={`Playstyle card ${index + 1}`}
                  className={`grid gap-4 rounded-md border bg-[var(--surface)] p-4 shadow-[var(--shadow-panel)] ${
                    selected
                      ? 'border-[#d8b45a] ring-2 ring-[rgb(216_180_90_/_0.42)]'
                      : dropTargetClusterId === cluster.id
                        ? 'border-[var(--accent)] ring-2 ring-[rgb(240_127_104_/_0.28)]'
                      : 'border-[var(--border)]'
                  }`}
                  onDragOver={(event) => {
                    event.preventDefault();
                    setDropTargetClusterId(cluster.id);
                  }}
                  onDragLeave={() => setDropTargetClusterId(null)}
                  onDrop={(event) => {
                    event.preventDefault();
                    handleDropHero(cluster.id);
                  }}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="text-xl font-semibold text-[var(--text-primary)]">
                        {cluster.name ||
                          suggestions[0]?.label ||
                          'Playstyle'}
                      </h3>
                      <span className="mt-2 inline-flex rounded border border-[var(--border)] px-2 py-0.5 text-xs font-semibold text-[var(--text-secondary)]">
                        {provenanceLabel(cluster)}
                      </span>
                    </div>
                    {savedClusterId === cluster.id ? (
                      <span className="rounded border border-[var(--border)] px-2 py-1 text-xs text-[var(--text-secondary)]">
                        Enregistré
                      </span>
                    ) : null}
                  </div>

                  <RadarChart series={[toClusterRadarSeries(cluster)]} />

                  <div className="grid gap-2">
                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                      Héros
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {cluster.heroIds.length === 0 ? (
                        <p className="rounded border border-dashed border-[var(--border)] px-3 py-2 text-sm text-[var(--text-secondary)]">
                          Drop heroes here
                        </p>
                      ) : null}
                      {cluster.heroIds.map((heroId) => {
                        const hero = heroes.find((item) => item.id === heroId);
                        return hero ? (
                          <div
                            key={heroId}
                            aria-label={`Inspect ${hero.displayName}`}
                            className={`relative rounded ${
                              draggedHero?.heroId === heroId
                                ? 'opacity-55 ring-2 ring-[var(--accent)]'
                                : ''
                            }`}
                            draggable
                            role="button"
                            tabIndex={0}
                            {...inspectionApi.triggerProps(0, {
                              id: `hero-${heroId}`,
                              type: 'hero',
                              heroId,
                            })}
                            onDragEnd={() => {
                              setDraggedHero(null);
                              setDropTargetClusterId(null);
                            }}
                            onDragStart={(event) => {
                              event.dataTransfer.effectAllowed = 'copyMove';
                              event.dataTransfer.setData('text/plain', heroId);
                              setDraggedHero({
                                heroId,
                                sourceClusterId: cluster.id,
                              });
                            }}
                          >
                            <HeroThumbnail
                              hero={hero}
                              size="small"
                              className="rounded"
                            />
                            {allowMultiMembership ? (
                              <button
                                aria-label={`Remove ${hero.displayName} from playstyle ${index + 1}`}
                                className="absolute -right-1 -top-1 grid h-5 w-5 place-items-center rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] text-xs font-bold text-[var(--text-primary)]"
                                type="button"
                                onClick={() =>
                                  handleRemoveMembership(cluster.id, heroId)
                                }
                              >
                                ×
                              </button>
                            ) : null}
                          </div>
                        ) : (
                          <span
                            key={heroId}
                            className="rounded border border-[var(--border)] px-2 py-1 text-xs text-[var(--text-secondary)]"
                          >
                            {heroId}
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid gap-2">
                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                      Suggested names
                    </p>
                    <div className="grid gap-2">
                      {suggestions.map((suggestion, suggestionIndex) => (
                        <button
                          key={`${suggestion.source}-${suggestion.label}-${suggestionIndex}`}
                          className="flex min-h-10 items-center justify-between rounded-md border border-[var(--border)] px-3 py-2 text-left text-sm text-[var(--text-primary)]"
                          type="button"
                          onClick={() =>
                            setDraftNames((current) => ({
                              ...current,
                              [cluster.id]: suggestion.label,
                            }))
                          }
                        >
                          <span>{suggestion.label}</span>
                          <span>{suggestion.scorePercent}%</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <label className="grid gap-2 text-sm font-medium text-[var(--text-primary)]">
                    Or name it yourself
                    <input
                      className="min-h-10 rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] px-3 text-[var(--text-primary)]"
                      value={draftName}
                      onChange={(event) =>
                        setDraftNames((current) => ({
                          ...current,
                          [cluster.id]: event.target.value,
                        }))
                      }
                    />
                  </label>
                  <div className="flex justify-end">
                    <button
                      className="min-h-10 rounded-md bg-[var(--accent)] px-4 py-2 font-semibold text-white"
                      type="button"
                      onClick={() => handleSave(cluster)}
                    >
                      Save
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
          <PlaystyleLandscape
            clusters={landscapeClusters}
            collapsed={personalLandscapeCollapsed}
            onToggleCollapsed={() =>
              setPersonalLandscapeCollapsed((current) => !current)
            }
            selectedClusterId={selectedClusterId}
            onSelectCluster={setSelectedClusterId}
            inspection={
              inspectionApi as InspectionPathApi<PlaystyleLandscapeInspection>
            }
          />
          <CollectivePlaystyleLandscape
            nodes={collectiveLandscape.nodes}
            edges={collectiveLandscape.edges}
            observations={collectiveLandscape.observations}
            collapsed={collectiveLandscapeCollapsed}
            onToggleCollapsed={() =>
              setCollectiveLandscapeCollapsed((current) => !current)
            }
            selectedNodeId={selectedCollectiveNodeId}
            onSelectNode={setSelectedCollectiveNodeId}
            inspection={
              inspectionApi as InspectionPathApi<PlaystyleLandscapeInspection>
            }
          />
          {selectedCommunityRegion ? (
            <form
              className="grid gap-3 rounded-md border border-[var(--border)] bg-[var(--surface)] px-4 py-3"
              onSubmit={(event) => {
                event.preventDefault();
                void handleSaveCommunityRegionName(selectedCommunityRegion.id);
              }}
            >
              <div className="flex flex-wrap items-end gap-3">
                <label className="grid min-w-[220px] flex-1 gap-1 text-sm font-semibold text-[var(--text-primary)]">
                  Name this collective region
                  <input
                    className="min-h-10 rounded-md border border-[var(--border)] bg-[var(--background)] px-3 text-sm text-[var(--text-primary)]"
                    value={
                      draftRegionNames[selectedCommunityRegion.id] ??
                      selectedCommunityRegion.label ??
                      ''
                    }
                    onChange={(event) =>
                      setDraftRegionNames((current) => ({
                        ...current,
                        [selectedCommunityRegion.id]: event.target.value,
                      }))
                    }
                  />
                </label>
                <button
                  className="min-h-10 rounded-md bg-[var(--accent)] px-4 text-sm font-semibold text-white"
                  type="submit"
                >
                  Save region name
                </button>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                Your name appears for you first. Other players see the most
                common community name, then nearby cluster names if nobody has
                named the region.
              </p>
              {regionNameMessage ? (
                <p className="text-sm text-[var(--text-secondary)]">
                  {regionNameMessage}
                </p>
              ) : null}
            </form>
          ) : null}
          {collectiveStructureInputs.length < 3 ? (
            <p className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--text-secondary)]">
              Collective structure is still sparse. Your playstyles are shown in
              the available collective space; placeholder examples can be shown
              for orientation without changing that structure.
            </p>
          ) : null}
          <div className="flex flex-wrap items-center justify-end gap-4 rounded-md border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm font-semibold text-[var(--text-primary)]">
            <span className="text-xs uppercase tracking-wide text-[var(--text-secondary)]">
              Collective layers
            </span>
            <label className="inline-flex items-center gap-2">
              <input
                checked={showPlaceholderCollective}
                type="checkbox"
                onChange={(event) =>
                  setShowPlaceholderCollective(event.target.checked)
                }
              />
              Placeholder examples
            </label>
            <label className="inline-flex items-center gap-2">
              <input
                checked={showComputedCollective}
                type="checkbox"
                onChange={(event) =>
                  setShowComputedCollective(event.target.checked)
                }
              />
              App computed
            </label>
            <label className="inline-flex items-center gap-2">
              <input
                checked={showHumanCollective}
                type="checkbox"
                onChange={(event) =>
                  setShowHumanCollective(event.target.checked)
                }
              />
              Human saved
            </label>
          </div>
        </>
          )}
        </InspectionPath>
      )}
    </section>
  );
}

function PlaystyleResolutionControl({
  activeK,
  candidates,
  locked,
  maxK,
  message,
  recommendedK,
  recommendedRanks,
  onChange,
  onLock,
}: {
  activeK: number;
  candidates: AgglomerativeCutCandidateScore[];
  locked: boolean;
  maxK: number;
  message: string | null;
  recommendedK: number;
  recommendedRanks: Map<number, RecommendationRank>;
  onChange: (value: number) => void;
  onLock: () => void;
}) {
  const candidateOptions = Array.from(
    { length: Math.max(1, maxK) },
    (_, index) => index + 1,
  );
  return (
    <CollapsiblePanel
      actions={
        <span className="flex flex-wrap items-center gap-2">
          <span className="rounded border border-[var(--border)] px-2 py-1 text-xs text-[var(--text-secondary)]">
            Broad to detailed
          </span>
          <button
            aria-label={
              locked
                ? `Resolution ${activeK} locked`
                : `Lock resolution ${activeK}`
            }
            className="rounded border border-[var(--border)] px-2 py-1 text-xs font-semibold text-[var(--text-primary)] disabled:opacity-60"
            disabled={locked}
            type="button"
            onClick={onLock}
          >
            {locked ? 'Locked' : 'Lock'}
          </button>
        </span>
      }
      description={`${activeK} playstyle${activeK > 1 ? 's' : ''}. Recommended: ${recommendedK}.${locked ? ' Locked for your profile.' : ''}`}
      headingLevel={3}
      title="Playstyle resolution"
    >
      <input
        aria-label="Playstyle resolution"
        className="w-full accent-[var(--accent)]"
        max={maxK}
        min={1}
        type="range"
        value={activeK}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {candidateOptions.map((k) => {
          const rank = recommendedRanks.get(k) ?? null;
          const selected = k === activeK;
          return (
            <button
              key={k}
              aria-label={`${k} playstyles${
                rank ? `, ${rank.label} recommended` : ''
              }`}
              className={`grid min-h-16 gap-1 rounded-md border px-2 py-2 text-center text-sm transition ${getResolutionOptionClass(
                rank,
                selected,
              )}`}
              type="button"
              onClick={() => onChange(k)}
            >
              <span className="font-semibold">{k}</span>
              <span className="text-xs">{rank?.label ?? 'Explore'}</span>
            </button>
          );
        })}
      </div>
      {message ? (
        <p className="text-sm text-[var(--text-secondary)]">{message}</p>
      ) : null}
    </CollapsiblePanel>
  );
}

type RecommendationRank = {
  label: 'Gold' | 'Silver' | 'Bronze';
  order: number;
};

function rankRecommendedCandidates(
  candidates: AgglomerativeCutCandidateScore[],
  recommendedK: number,
): Map<number, RecommendationRank> {
  const labels: RecommendationRank['label'][] = ['Gold', 'Silver', 'Bronze'];
  const recommended = candidates.find((candidate) => candidate.k === recommendedK);
  const alternatives = candidates
    .filter((candidate) => candidate.k !== recommendedK)
    .sort((left, right) => {
      if (left.score !== right.score) {
        return left.score - right.score;
      }
      return left.k - right.k;
    });
  const ranked = [...(recommended ? [recommended] : []), ...alternatives]
    .slice(0, 3);
  return new Map(
    ranked.map((candidate, index) => [
      candidate.k,
      { label: labels[index], order: index + 1 },
    ]),
  );
}

function getResolutionOptionClass(
  rank: RecommendationRank | null,
  selected: boolean,
): string {
  const selectedClass = selected
    ? 'ring-2 ring-[var(--accent-hover)]'
    : 'opacity-55 hover:opacity-90';
  if (!rank) {
    return `${selectedClass} border-[var(--border)] text-[var(--text-secondary)]`;
  }

  const palette = {
    Gold: 'border-[#d8b45a] bg-[rgb(216_180_90_/_0.18)] text-[var(--text-primary)]',
    Silver:
      'border-[#b9c0c9] bg-[rgb(185_192_201_/_0.14)] text-[var(--text-primary)]',
    Bronze:
      'border-[#b8895b] bg-[rgb(184_137_91_/_0.15)] text-[var(--text-primary)]',
  }[rank.label];
  return `${selectedClass} ${palette}`;
}

function isCollectiveRegionVisible(
  region: CommunityPlaystyleRegion,
  visibleSources: {
    placeholder: boolean;
    appComputed: boolean;
    human: boolean;
  },
): boolean {
  const counts = region.observationSourceCounts;
  if (!counts) {
    return true;
  }
  return (
    (visibleSources.placeholder && counts.placeholder > 0) ||
    (visibleSources.appComputed && counts.appComputed > 0) ||
    (visibleSources.human && counts.human > 0)
  );
}

function preferredObservationLabel(
  personalClusterId: string,
  labels: PlaystyleLabel[],
  observations: PlaystyleLabelObservation[],
): string | null {
  const labelsById = new Map(labels.map((label) => [label.id, label.label]));
  const match = observations
    .filter((observation) => observation.personalClusterId === personalClusterId)
    .sort((left, right) => {
      if (left.weight !== right.weight) {
        return right.weight - left.weight;
      }
      return left.labelId.localeCompare(right.labelId);
    })[0];
  return match ? (labelsById.get(match.labelId) ?? match.labelId) : null;
}

function observationSubtitle(cluster: PersonalPlaystyleCluster): string {
  if (cluster.sourceConfigurationId === 'synthetic-collective-fixture-v2') {
    return 'Placeholder observation';
  }
  return provenanceLabel(cluster);
}

function relatedConceptsForNode(
  node: CollectiveLandscapeNode,
  collectiveNodes: CollectiveLandscapeNode[],
  collectiveEdges: CollectiveLandscapeEdge[],
): CollectiveLandscapeNode[] {
  return collectiveEdges
    .filter((edge) => edge.sourceId === node.id || edge.targetId === node.id)
    .sort((left, right) => {
      if (left.distance !== right.distance) {
        return left.distance - right.distance;
      }
      return left.id.localeCompare(right.id);
    })
    .slice(0, 4)
    .map((edge) =>
      edge.sourceId === node.id ? edge.targetId : edge.sourceId,
    )
    .map((id) => collectiveNodes.find((candidate) => candidate.id === id))
    .filter(
      (candidate): candidate is CollectiveLandscapeNode =>
        candidate !== undefined && candidate.type === 'community-region',
    );
}

function toLandscapeClusters(
  clusters: PersonalPlaystyleCluster[],
  heroes: { id: string; displayName: string }[],
): PlaystyleLandscapeCluster[] {
  return clusters.map((cluster, index) => ({
    id: cluster.id,
    label: cluster.name ?? `Playstyle ${index + 1}`,
    heroIds: cluster.heroIds,
    heroNames: cluster.heroIds.map(
      (heroId) =>
        heroes.find((hero) => hero.id === heroId)?.displayName ?? heroId,
    ),
    centroid: cluster.centroid,
  }));
}

function renderInspectionPanel({
  item,
  level,
  inspectionApi,
  clusters,
  collectiveNodes,
  heroes,
  evaluations,
  collectiveInputs,
  collectiveLabels,
  collectiveLabelObservations,
  collectiveEdges,
}: {
  item: ProfileInspectionItem;
  level: number;
  inspectionApi: InspectionPathApi<ProfileInspectionItem>;
  clusters: PersonalPlaystyleCluster[];
  collectiveNodes: CollectiveLandscapeNode[];
  heroes: Hero[];
  evaluations: PlayerHeroEvaluationV2[];
  collectiveInputs: PersonalPlaystyleCluster[];
  collectiveLabels: PlaystyleLabel[];
  collectiveLabelObservations: PlaystyleLabelObservation[];
  collectiveEdges: CollectiveLandscapeEdge[];
}) {
  if (item.type === 'personal-node') {
    const cluster = clusters.find((candidate) => candidate.id === item.clusterId);
    if (!cluster) {
      return null;
    }
    return (
      <NodeInspectionPanel
        api={inspectionApi}
        centroid={cluster.centroid}
        heroIds={cluster.heroIds}
        heroes={heroes}
        level={level}
        subtitle={provenanceLabel(cluster)}
        title={cluster.name ?? 'Playstyle'}
      />
    );
  }

  if (item.type === 'collective-observation') {
    const cluster = collectiveInputs.find(
      (candidate) => candidate.id === item.observationId,
    );
    if (!cluster) {
      return null;
    }
    return (
      <NodeInspectionPanel
        api={inspectionApi}
        centroid={cluster.centroid}
        heroIds={cluster.heroIds}
        heroes={heroes}
        level={level}
        subtitle={observationSubtitle(cluster)}
        title={
          cluster.name ??
          preferredObservationLabel(
            cluster.id,
            collectiveLabels,
            collectiveLabelObservations,
          ) ??
          'Collective observation'
        }
      />
    );
  }

  if (item.type === 'collective-node') {
    const node = collectiveNodes.find((candidate) => candidate.id === item.nodeId);
    if (!node) {
      return null;
    }
    const heroIds = uniqueSorted(
      [
        ...clusters
          .filter((cluster) => node.personalClusterIds?.includes(cluster.id))
          .flatMap((cluster) => cluster.heroIds),
        ...collectiveInputs
          .filter((cluster) => node.personalClusterIds?.includes(cluster.id))
          .flatMap((cluster) => cluster.heroIds),
      ],
    );
    return (
      <NodeInspectionPanel
        api={inspectionApi}
        centroid={node.centroid}
        heroIds={heroIds}
        heroes={heroes}
        labelSummaries={
          node.type === 'community-region' ? node.labelSummaries ?? [] : []
        }
        level={level}
        relatedConcepts={
          node.type === 'community-region'
            ? relatedConceptsForNode(node, collectiveNodes, collectiveEdges)
            : []
        }
        subtitle={
          node.type === 'personal-playstyle'
            ? 'Mine'
            : `${node.observationCount ?? 0} observations`
        }
        title={node.label ?? 'Collective region'}
      />
    );
  }

  if (item.type === 'personal-edge') {
    const source = clusters.find((cluster) => cluster.id === item.sourceId);
    const target = clusters.find((cluster) => cluster.id === item.targetId);
    if (!source || !target) {
      return null;
    }
    return (
      <EdgeInspectionPanel
        left={{
          id: source.id,
          label: source.name ?? 'Playstyle',
          centroid: source.centroid,
        }}
        right={{
          id: target.id,
          label: target.name ?? 'Playstyle',
          centroid: target.centroid,
        }}
      />
    );
  }

  if (item.type === 'collective-edge') {
    const source = collectiveNodes.find((node) => node.id === item.sourceId);
    const target = collectiveNodes.find((node) => node.id === item.targetId);
    if (!source || !target) {
      return null;
    }
    return (
      <EdgeInspectionPanel
        left={{
          id: source.id,
          label: source.label ?? 'Collective region',
          centroid: source.centroid,
        }}
        right={{
          id: target.id,
          label: target.label ?? 'Collective region',
          centroid: target.centroid,
        }}
      />
    );
  }

  const hero = heroes.find((candidate) => candidate.id === item.heroId);
  const evaluation = evaluations.find(
    (candidate) =>
      candidate.heroId === item.heroId && isCompleteHeroEvaluation(candidate),
  );
  return (
    <div className="grid gap-3">
      <div>
        <p className="text-base font-semibold text-[var(--text-primary)]">
          {hero?.displayName ?? item.heroId}
        </p>
        <p className="text-xs text-[var(--text-secondary)]">
          Personal hero evaluation
        </p>
      </div>
      {hero && evaluation && isCompleteHeroEvaluation(evaluation) ? (
        <RadarChart series={[toHeroRadarSeries(hero.displayName, evaluation)]} />
      ) : (
        <p className="rounded border border-[var(--border)] px-3 py-2 text-sm text-[var(--text-secondary)]">
          No complete personal radar yet.
        </p>
      )}
    </div>
  );
}

function NodeInspectionPanel({
  api,
  centroid,
  heroIds,
  heroes,
  labelSummaries = [],
  level,
  relatedConcepts = [],
  subtitle,
  title,
}: {
  api: InspectionPathApi<ProfileInspectionItem>;
  centroid: CompleteHeroMetricMap;
  heroIds: string[];
  heroes: Hero[];
  labelSummaries?: { label: string; weight: number }[];
  level: number;
  relatedConcepts?: CollectiveLandscapeNode[];
  subtitle: string;
  title: string;
}) {
  const totalLabelWeight = labelSummaries.reduce(
    (sum, label) => sum + label.weight,
    0,
  );
  return (
    <div className="grid gap-3">
      <div>
        <p className="text-base font-semibold text-[var(--text-primary)]">
          {title}
        </p>
        <p className="text-xs text-[var(--text-secondary)]">{subtitle}</p>
      </div>
      <RadarChart series={[toCentroidRadarSeries('inspection-node', title, centroid)]} />
      <div className="grid gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
          Heroes
        </p>
        {heroIds.length === 0 ? (
          <p className="text-sm text-[var(--text-secondary)]">
            No hero examples available yet.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {heroIds.map((heroId) => {
              const hero = heroes.find((candidate) => candidate.id === heroId);
              return (
                <button
                  key={heroId}
                  aria-label={`Inspect ${hero?.displayName ?? heroId}`}
                  className="rounded border border-[var(--border)] bg-[var(--surface)] p-1 text-xs text-[var(--text-primary)]"
                  type="button"
                  {...api.triggerProps(level + 1, {
                    id: `hero-${heroId}`,
                    type: 'hero',
                    heroId,
                  })}
                >
                  {hero ? (
                    <HeroThumbnail hero={hero} size="small" className="rounded" />
                  ) : (
                    heroId
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
      {labelSummaries.length > 0 ? (
        <div className="grid gap-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            Common labels
          </p>
          <div className="grid gap-1 text-sm text-[var(--text-secondary)]">
            {labelSummaries.slice(0, 4).map((label) => (
              <div
                key={label.label}
                className="flex items-center justify-between gap-3 rounded border border-[var(--border)] px-2 py-1"
              >
                <span>{label.label}</span>
                <span className="font-semibold text-[var(--text-primary)]">
                  {Math.round((label.weight / totalLabelWeight) * 100)}%
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : null}
      {relatedConcepts.length > 0 ? (
        <div className="grid gap-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
            Related concepts
          </p>
          <div className="flex flex-wrap gap-2">
            {relatedConcepts.map((concept) => (
              <button
                key={concept.id}
                className="rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs font-semibold text-[var(--text-primary)]"
                type="button"
                {...api.triggerProps(level + 1, {
                  id: `collective-node-${concept.id}`,
                  type: 'collective-node',
                  nodeId: concept.id,
                })}
              >
                {concept.label ?? 'Collective region'}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function EdgeInspectionPanel({
  left,
  right,
}: {
  left: { id: string; label: string; centroid: CompleteHeroMetricMap };
  right: { id: string; label: string; centroid: CompleteHeroMetricMap };
}) {
  const differences = topMetricDifferences(left.centroid, right.centroid);
  return (
    <div className="grid gap-3">
      <div>
        <p className="text-base font-semibold text-[var(--text-primary)]">
          {left.label} vs {right.label}
        </p>
        <p className="text-xs text-[var(--text-secondary)]">
          Difference between connected playstyles
        </p>
      </div>
      <RadarChart
        series={[
          toCentroidRadarSeries(left.id, left.label, left.centroid),
          toCentroidRadarSeries(right.id, right.label, right.centroid),
        ]}
      />
      <div className="grid gap-1 text-sm text-[var(--text-secondary)]">
        {differences.map((difference) => (
          <div
            key={difference.metricId}
            className="flex items-center justify-between gap-3 rounded border border-[var(--border)] px-2 py-1"
          >
            <span>{heroMetricCopy[difference.metricId].label}</span>
            <span className="font-semibold text-[var(--text-primary)]">
              {difference.left} / {difference.right}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function toCentroidRadarSeries(
  id: string,
  label: string,
  centroid: CompleteHeroMetricMap,
): RadarSeries {
  return {
    heroId: id,
    heroName: label,
    points: heroMetricIds.map((metricId) => ({
      metricId,
      label: heroMetricCopy[metricId].label,
      value: centroid[metricId],
    })),
  };
}

function toHeroRadarSeries(
  heroName: string,
  evaluation: PlayerHeroEvaluationV2,
): RadarSeries {
  return {
    heroId: evaluation.heroId,
    heroName,
    points: heroMetricIds.map((metricId) => ({
      metricId,
      label: heroMetricCopy[metricId].label,
      value: evaluation.metrics[metricId] ?? 0,
    })),
  };
}

function topMetricDifferences(
  left: CompleteHeroMetricMap,
  right: CompleteHeroMetricMap,
): { metricId: HeroMetricId; left: number; right: number; delta: number }[] {
  return heroMetricIds
    .map((metricId) => ({
      metricId,
      left: left[metricId],
      right: right[metricId],
      delta: Math.abs(left[metricId] - right[metricId]),
    }))
    .sort((leftDifference, rightDifference) => {
      if (leftDifference.delta !== rightDifference.delta) {
        return rightDifference.delta - leftDifference.delta;
      }
      return leftDifference.metricId.localeCompare(rightDifference.metricId);
    })
    .slice(0, 3);
}

function uniqueSorted(values: string[]): string[] {
  return [...new Set(values)].sort((left, right) => left.localeCompare(right));
}

function applySavedNameOverrides(
  clusters: PersonalPlaystyleCluster[],
  savedNames: Record<string, string | null>,
): PersonalPlaystyleCluster[] {
  return clusters.map((cluster) =>
    Object.prototype.hasOwnProperty.call(savedNames, cluster.id)
      ? { ...cluster, name: savedNames[cluster.id] }
      : cluster,
  );
}

function markSavedPlayerConfiguration(
  clusters: PersonalPlaystyleCluster[],
): PersonalPlaystyleCluster[] {
  return clusters.map((cluster) => ({
    ...cluster,
    membershipSource: 'manual',
    provenance:
      cluster.provenance === 'manual' ? 'manual' : 'manual-edited',
  }));
}

function provenanceLabel(cluster: PersonalPlaystyleCluster): string {
  if (cluster.provenance === 'manual') {
    return 'Manual';
  }
  if (
    cluster.provenance === 'manual-edited' ||
    cluster.membershipSource === 'manual'
  ) {
    return 'Edited';
  }
  return 'Computed';
}

function createManualClusterId(
  playerId: string,
  clusters: PersonalPlaystyleCluster[],
): string {
  const existingIds = new Set(clusters.map((cluster) => cluster.id));
  let index = clusters.length + 1;
  let id = `manual-${playerId}-${index}`;
  while (existingIds.has(id)) {
    index += 1;
    id = `manual-${playerId}-${index}`;
  }
  return id;
}

function emptyCentroid(): CompleteHeroMetricMap {
  return Object.fromEntries(
    heroMetricIds.map((metricId) => [metricId, 0]),
  ) as CompleteHeroMetricMap;
}

function positionForHero(
  heroId: string,
  evaluations: { heroId: string; position: EvaluationPosition }[],
): DotaPosition | undefined {
  return evaluations
    .filter((evaluation) => evaluation.heroId === heroId)
    .filter((evaluation) => isDotaPosition(evaluation.position))
    .map((evaluation) => evaluation.position)
    .filter((position): position is DotaPosition => isDotaPosition(position))
    .sort((left, right) => left - right)[0];
}

function toComputedCollectiveObservation(
  cluster: PersonalPlaystyleCluster,
): PersonalPlaystyleCluster {
  const configurationId = cluster.sourceConfigurationId ?? 'computed';
  return {
    ...cluster,
    id: `computed-observation-${configurationId}-${cluster.id}`,
    membershipSource: 'computed',
    provenance: 'computed',
  };
}

function toHumanCollectiveObservation(
  cluster: PersonalPlaystyleCluster,
): PersonalPlaystyleCluster {
  return {
    ...cluster,
    id: `human-observation-${cluster.id}`,
    membershipSource: 'manual',
    provenance: cluster.provenance === 'manual' ? 'manual' : 'manual-edited',
  };
}

function toClusterRadarSeries(cluster: PersonalPlaystyleCluster): RadarSeries {
  return {
    heroId: cluster.id,
    heroName: cluster.name ?? 'Playstyle',
    points: heroMetricIds.map((metricId) => ({
      metricId,
      label: heroMetricCopy[metricId].label,
      value: cluster.centroid[metricId],
    })),
  };
}
