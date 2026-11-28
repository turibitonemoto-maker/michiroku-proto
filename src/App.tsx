/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Navigation,
  Footprints,
  Play,
  Square,
  Pause,
  Camera,
  Receipt,
  Calendar,
  Settings,
  AlertTriangle,
  CheckCircle,
  X,
  Loader2,
  Layers,
  Feather,
  Clock,
  Flame,
  TrendingUp,
  MapPin,
  ChevronRight,
  Compass,
  BookOpen,
  Route,
  MessageSquare,
  Plus,
  ArrowRight,
  Wallet,
  Activity,
  ChevronUp,
  ChevronDown,
  Navigation2,
  Sunset,
  Sunrise,
  SlidersHorizontal,
  Users,
  Flag,
  Sparkles
} from 'lucide-react';

// 移動手段の定義
export type TransportMode = 'walk' | 'bike' | 'car' | 'train' | 'bus' | 'plane' | 'ferry';

export interface RoutePoint {
  lat: number;
  lng: number;
  timestamp: number;
  speedKmh: number;
  mode: TransportMode;
}

export interface SpotNote {
  id: string;
  time: string;
  locationName: string;
  comment: string;
  imageUrl?: string;
  cost?: number;
  lat: number;
  lng: number;
}

// チェックポイント（目的地）の型定義
export interface DestinationTarget {
  name: string;
  lat: number;
  lng: number;
  estimatedTime?: string;
  isMain: boolean;
}

// 過去の旅の記録（カード形式）の型定義
export interface TripRecord {
  id: string;
  title: string;
  date: string;
  coverImage: string;
  tag: string;
  distanceKm: number;
  durationStr: string;
  totalCost: number;
  calories: number;
  days: number;
  spots: SpotNote[];
  summary: string;
}

// 国土地理院 & 補助マップタイルの定義
const MAP_LAYERS = {
  gsi_std: {
    name: '国土地理院 (標準地図)',
    url: 'https://cyberjapandata.gsi.go.jp/xyz/std/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank">国土地理院</a>',
    maxZoom: 18,
  },
  gsi_pale: {
    name: '国土地理院 (淡色地図)',
    url: 'https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank">国土地理院</a>',
    maxZoom: 18,
  },
  osm: {
    name: 'OpenStreetMap',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19,
  },
  gsi_photo: {
    name: '国土地理院 (航空写真)',
    url: 'https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{z}/{x}/{y}.jpg',
    attribution: '&copy; 国土地理院',
    maxZoom: 18,
  }
};

// 移動手段ごとのカラーパレット・定義（温度色ではなく、手段ごとに明確に識別できる高品質カラー）
export const TRANSPORT_CONFIG: Record<
  TransportMode,
  { name: string; icon: string; color: string; bgClass: string; textClass: string; borderColor: string; dashArray?: string }
> = {
  walk: {
    name: '徒歩',
    icon: '🚶‍♂️',
    color: '#10b981', // エメラルドグリーン
    bgClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    textClass: 'text-emerald-400',
    borderColor: '#10b981',
  },
  bike: {
    name: '自転車',
    icon: '🚲',
    color: '#06b6d4', // シアン（水色）
    bgClass: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
    textClass: 'text-cyan-400',
    borderColor: '#06b6d4',
  },
  car: {
    name: '車',
    icon: '🚗',
    color: '#f97316', // オレンジ
    bgClass: 'bg-orange-500/20 text-orange-300 border-orange-500/40',
    textClass: 'text-orange-400',
    borderColor: '#f97316',
  },
  bus: {
    name: 'バス',
    icon: '🚌',
    color: '#eab308', // イエローゴールド
    bgClass: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/40',
    textClass: 'text-yellow-400',
    borderColor: '#eab308',
  },
  train: {
    name: '列車・電車',
    icon: '🚃',
    color: '#a855f7', // パープル（紫）
    bgClass: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
    textClass: 'text-purple-400',
    borderColor: '#a855f7',
  },
  ferry: {
    name: '船・フェリー',
    icon: '⛴️',
    color: '#3b82f6', // マリンブルー
    bgClass: 'bg-blue-500/20 text-blue-300 border-blue-500/40',
    textClass: 'text-blue-400',
    borderColor: '#3b82f6',
  },
  plane: {
    name: '飛行機',
    icon: '✈️',
    color: '#f43f5e', // ローズピンク（点線）
    bgClass: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    textClass: 'text-rose-400',
    borderColor: '#f43f5e',
    dashArray: '8, 8',
  }
};

// 速度から瞬間的な候補モードを算出
export const getCandidateModeFromSpeed = (speedKmh: number): TransportMode => {
  if (speedKmh <= 6.5) return 'walk';
  if (speedKmh <= 22) return 'bike';
  if (speedKmh <= 45) return 'bus';
  if (speedKmh <= 120) return 'car';
  return 'train';
};

// サンプルの旅記録カード群
const INITIAL_TRIP_RECORDS: TripRecord[] = [
  {
    id: 'trip-1',
    title: '春の古都散策と隠れ家洋食めぐり',
    date: '2026年9月28日',
    coverImage: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=800&auto=format&fit=crop&q=80',
    tag: '街歩き・グルメ',
    distanceKm: 8.45,
    durationStr: '3時間15分',
    totalCost: 3200,
    calories: 420,
    days: 1,
    summary: '旧市街の路地裏をのんびり歩き、クラーク亭で特製ランチを堪能。',
    spots: [
      {
        id: 's1',
        time: '11:30',
        locationName: 'クラーク亭',
        comment: '名物ハンバーグセットを注文。デミグラスソースが絶品！',
        imageUrl: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=600&auto=format&fit=crop&q=80',
        cost: 1350,
        lat: 35.6812,
        lng: 139.7671,
      },
      {
        id: 's2',
        time: '13:45',
        locationName: '木漏れ日珈琲店',
        comment: '自家焙煎の深煎りコーヒーと和菓子でひと息休憩。',
        imageUrl: 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=600&auto=format&fit=crop&q=80',
        cost: 650,
        lat: 35.6835,
        lng: 139.7650,
      }
    ]
  },
  {
    id: 'trip-2',
    title: '海風を感じるシーサイドサイクリング旅',
    date: '2026年9月15日',
    coverImage: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800&auto=format&fit=crop&q=80',
    tag: '自転車・ツーリング',
    distanceKm: 24.8,
    durationStr: '2時間40分',
    totalCost: 1850,
    calories: 740,
    days: 1,
    summary: '海岸線の遊歩道を自転車で走破。爽快な潮風と夕日を楽しんだ。',
    spots: [
      {
        id: 's3',
        time: '15:20',
        locationName: '道の駅 うみかぜの丘',
        comment: 'ご当地の塩ソフトクリームを食べながら休憩。',
        cost: 450,
        lat: 35.6700,
        lng: 139.7500,
      }
    ]
  },
  {
    id: 'trip-3',
    title: '旧街道宿場町をめぐる徒歩の旅',
    date: '2026年8月22日',
    coverImage: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?w=800&auto=format&fit=crop&q=80',
    tag: '街道歩き・歴史',
    distanceKm: 14.2,
    durationStr: '4時間50分',
    totalCost: 4500,
    calories: 710,
    days: 1,
    summary: '江戸時代の面影を残す宿場町を歩き通した充実の1日。',
    spots: []
  }
];

export default function App() {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const currentTileLayerRef = useRef<L.TileLayer | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const accuracyCircleRef = useRef<L.Circle | null>(null);
  const targetMarkerRef = useRef<L.Marker | null>(null);
  const polylineSegmentsRef = useRef<L.Polyline[]>([]);
  const watchIdRef = useRef<number | null>(null);

  // 下部タブナビゲーション: 'map' | 'logbook' | 'plan' | 'stats'
  const [activeTab, setActiveTab] = useState<'map' | 'logbook' | 'plan' | 'stats'>('map');

  // マップの種類選択
  const [selectedLayerKey, setSelectedLayerKey] = useState<keyof typeof MAP_LAYERS>('gsi_std');
  const [showLayerMenu, setShowLayerMenu] = useState<boolean>(false);

  // 記録ステータス: 'idle' | 'recording' | 'paused'
  const [recordState, setRecordState] = useState<'idle' | 'recording' | 'paused'>('idle');
  const [elapsedTime, setElapsedTime] = useState<number>(0);
  const [distanceKm, setDistanceKm] = useState<number>(0);
  const [currentSpeedKmh, setCurrentSpeedKmh] = useState<number>(0);
  const [currentElevation, setCurrentElevation] = useState<number>(24); // 標高 m
  const [currentMode, setCurrentMode] = useState<TransportMode>('walk');
  const [routePoints, setRoutePoints] = useState<RoutePoint[]>([]);

  // 一時的な速度変動で誤判定しないための判定バッファ（ヒステリシス）
  // 5秒以上連続して別の速度域が続いた場合のみ正式に乗り物を変更する
  const candidateModeRef = useRef<TransportMode>('walk');
  const candidateDurationRef = useRef<number>(0);
  const currentModeRef = useRef<TransportMode>('walk');

  // currentModeRef を常に同期
  useEffect(() => {
    currentModeRef.current = currentMode;
  }, [currentMode]);

  // YAMAP風ボトムシートの展開状態: 'expanded' | 'collapsed'
  const [isSheetExpanded, setIsSheetExpanded] = useState<boolean>(true);
  const [currentSheetTab, setCurrentSheetTab] = useState<'elevation' | 'speed'>('elevation');

  // 次の目的地（チェックポイント）
  const [nextDestination, setNextDestination] = useState<DestinationTarget>({
    name: '甘酒茶屋 (チェックポイント)',
    lat: 35.6880,
    lng: 139.7750,
    estimatedTime: '12:30',
    isMain: true,
  });

  // 旅の記録カードリスト
  const [tripRecords, setTripRecords] = useState<TripRecord[]>(INITIAL_TRIP_RECORDS);
  const [selectedTripDetail, setSelectedTripDetail] = useState<TripRecord | null>(null);

  // 現在進行中の旅のスポットメモ・費用
  const [currentSpots, setCurrentSpots] = useState<SpotNote[]>([]);

  // 位置情報の状態
  const [gpsStatus, setGpsStatus] = useState<'loading' | 'active' | 'error' | 'denied' | 'idle'>('idle');
  const [gpsErrorMsg, setGpsErrorMsg] = useState<string>('');
  const [currentCoord, setCurrentCoord] = useState<{ lat: number; lng: number } | null>(null);
  const [isFollowing, setIsFollowing] = useState<boolean>(true);

  // モーダル
  const [showEndModal, setShowEndModal] = useState<boolean>(false);
  const [showSaveSuccess, setShowSaveSuccess] = useState<boolean>(false);
  const [showSpotInputModal, setShowSpotInputModal] = useState<boolean>(false);

  // メモ入力用ステート
  const [newSpotName, setNewSpotName] = useState('');
  const [newSpotComment, setNewSpotComment] = useState('');
  const [newSpotCost, setNewSpotCost] = useState('');

  // 2点間の距離計算 (Haversine km)
  const calcDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  // 次の目的地までの残距離（km）
  const distanceToTargetKm = currentCoord
    ? calcDistance(currentCoord.lat, currentCoord.lng, nextDestination.lat, nextDestination.lng)
    : 1.25;

  // 使用金額合計
  const totalCost = currentSpots.reduce((acc, cur) => acc + (cur.cost || 0), 0);
  // カロリー消費 (徒歩体重60kg換算: 1km約50kcal)
  const calories = Math.round(distanceKm * 50);

  // YAMAP風の現在地アイコン（視野角付きのコーン扇形＋ブルーサークル）
  const createYamapLocationIcon = () => {
    return L.divIcon({
      className: 'yamap-user-icon',
      html: `
        <div style="position: relative; width: 44px; height: 44px; display: flex; align-items: center; justify-content: center;">
          <!-- 進行方向・視野角コーン（薄い青のグラデーション扇形） -->
          <div style="
            position: absolute;
            top: -14px;
            width: 0;
            height: 0;
            border-left: 20px solid transparent;
            border-right: 20px solid transparent;
            border-top: 32px solid rgba(59, 130, 246, 0.35);
            filter: blur(1px);
            transform-origin: bottom center;
          "></div>
          <!-- 現在地ポイント白枠＆青球 -->
          <div style="position: relative; width: 16px; height: 16px; background: #2563eb; border: 3px solid #ffffff; border-radius: 50%; box-shadow: 0 2px 6px rgba(0,0,0,0.4);"></div>
        </div>
      `,
      iconSize: [44, 44],
      iconAnchor: [22, 22],
    });
  };

  // マップ初期化
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [35.6812, 139.7671],
      zoom: 16,
      zoomControl: false,
    });

    const layerConfig = MAP_LAYERS[selectedLayerKey];
    const tileLayer = L.tileLayer(layerConfig.url, {
      attribution: layerConfig.attribution,
      maxZoom: layerConfig.maxZoom,
    }).addTo(map);
    currentTileLayerRef.current = tileLayer;

    // 次の目的地の旗ピンを設置
    const targetMarker = L.marker([nextDestination.lat, nextDestination.lng], {
      icon: L.divIcon({
        className: 'target-pin',
        html: `
          <div style="background: #ef4444; color: white; padding: 4px 8px; border-radius: 8px; font-size: 11px; font-weight: bold; white-space: nowrap; box-shadow: 0 3px 6px rgba(0,0,0,0.3); border: 2px solid white; display: flex; align-items: center; gap: 4px;">
            🏁 ${nextDestination.name}
          </div>
        `,
        iconAnchor: [30, 16],
      })
    }).addTo(map);
    targetMarkerRef.current = targetMarker;

    mapInstanceRef.current = map;

    map.on('dragstart', () => {
      setIsFollowing(false);
    });

    requestCurrentLocation(map, false);

    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // タブ切り替え時にLeafletのサイズを再計算
  useEffect(() => {
    if (activeTab === 'map' && mapInstanceRef.current) {
      setTimeout(() => {
        mapInstanceRef.current?.invalidateSize();
      }, 100);
    }
  }, [activeTab, isSheetExpanded]);

  // レイヤー切り替え
  const changeMapLayer = (key: keyof typeof MAP_LAYERS) => {
    if (!mapInstanceRef.current) return;
    setSelectedLayerKey(key);
    setShowLayerMenu(false);

    if (currentTileLayerRef.current) {
      mapInstanceRef.current.removeLayer(currentTileLayerRef.current);
    }

    const layerConfig = MAP_LAYERS[key];
    const newLayer = L.tileLayer(layerConfig.url, {
      attribution: layerConfig.attribution,
      maxZoom: layerConfig.maxZoom,
    }).addTo(mapInstanceRef.current);
    currentTileLayerRef.current = newLayer;
  };

  // 現在地更新の共通処理
  const updatePositionOnMap = (lat: number, lng: number, accuracy = 10, autoPan = true) => {
    const map = mapInstanceRef.current;
    if (!map) return;

    setCurrentCoord({ lat, lng });

    if (markerRef.current) {
      markerRef.current.setLatLng([lat, lng]);
    } else {
      const marker = L.marker([lat, lng], {
        icon: createYamapLocationIcon(),
        zIndexOffset: 1000,
      }).addTo(map);
      markerRef.current = marker;
    }

    if (accuracyCircleRef.current) {
      accuracyCircleRef.current.setLatLng([lat, lng]);
      accuracyCircleRef.current.setRadius(accuracy);
    } else {
      const circle = L.circle([lat, lng], {
        radius: accuracy,
        color: '#3b82f6',
        weight: 1,
        fillColor: '#93c5fd',
        fillOpacity: 0.15,
      }).addTo(map);
      accuracyCircleRef.current = circle;
    }

    if (autoPan && isFollowing) {
      map.panTo([lat, lng], { animate: true });
    }
  };

  // 現在地取得（1回）
  const requestCurrentLocation = (map?: L.Map | null, userTriggered = true) => {
    const targetMap = map || mapInstanceRef.current;
    if (!('geolocation' in navigator)) {
      setGpsStatus('error');
      setGpsErrorMsg('お使いの環境では位置情報がサポートされていません');
      return;
    }

    setGpsStatus('loading');
    setGpsErrorMsg('');
    setIsFollowing(true);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude, accuracy, altitude } = pos.coords;
        setGpsStatus('active');
        setGpsErrorMsg('');
        if (altitude !== null && !isNaN(altitude)) {
          setCurrentElevation(Math.round(altitude));
        }
        updatePositionOnMap(latitude, longitude, accuracy, true);
        if (targetMap && userTriggered && mapInstanceRef.current) {
          targetMap.setView([latitude, longitude], 17, { animate: true });
        }
      },
      (err) => {
        setGpsStatus('denied');
        if (err.code === 1) {
          setGpsErrorMsg('ブラウザで位置情報が拒否されています。URLバーの鍵マーク等から許可してください。');
        } else {
          setGpsErrorMsg('現在地を取得できませんでした。電波の良い場所でお試しください。');
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      }
    );
  };

  // 記録中の位置追跡とサーモカラー線描画
  useEffect(() => {
    let timer: NodeJS.Timeout;

    if (recordState === 'recording') {
      timer = setInterval(() => {
        setElapsedTime((prev) => prev + 1);
      }, 1000);

      if ('geolocation' in navigator) {
        watchIdRef.current = navigator.geolocation.watchPosition(
          (pos) => {
            const { latitude, longitude, accuracy, speed, altitude } = pos.coords;
            setGpsStatus('active');
            if (altitude !== null && !isNaN(altitude)) {
              setCurrentElevation(Math.round(altitude));
            }
            updatePositionOnMap(latitude, longitude, accuracy, true);

            // 速度の算出 (m/sからkm/h)
            let calculatedSpeed = speed ? speed * 3.6 : 0;

            // ★ 信号待ちや一時停止で移動手段がコロコロ変わらないためのヒステリシス判定
            // 速度が急変しても、5秒以上その速度帯が継続した場合のみ乗り物を切り替える
            const instantCandidate = getCandidateModeFromSpeed(calculatedSpeed);
            if (instantCandidate !== currentModeRef.current) {
              if (candidateModeRef.current === instantCandidate) {
                candidateDurationRef.current += 1;
                // 4回以上連続（約4〜5秒間持続）で初めて切り替え確定！
                if (candidateDurationRef.current >= 4) {
                  setCurrentMode(instantCandidate);
                  currentModeRef.current = instantCandidate;
                  candidateDurationRef.current = 0;
                }
              } else {
                candidateModeRef.current = instantCandidate;
                candidateDurationRef.current = 1;
              }
            } else {
              // 元のモードの速度域に戻った場合はカウンタリセット
              candidateDurationRef.current = 0;
            }

            setRoutePoints((prev) => {
              const activeMode = currentModeRef.current;
              if (prev.length > 0) {
                const last = prev[prev.length - 1];
                const timeDiffHours = (Date.now() - last.timestamp) / 3600000;
                const distDelta = calcDistance(last.lat, last.lng, latitude, longitude);

                if (!speed && timeDiffHours > 0) {
                  calculatedSpeed = distDelta / timeDiffHours;
                }

                if (distDelta > 0.003) {
                  setDistanceKm((d) => d + distDelta);
                  setCurrentSpeedKmh(calculatedSpeed);

                  // ★ 移動手段ごとのカラーで地図上のルート線を描画！
                  const modeConfig = TRANSPORT_CONFIG[activeMode];
                  if (mapInstanceRef.current) {
                    const segment = L.polyline(
                      [
                        [last.lat, last.lng],
                        [latitude, longitude]
                      ],
                      {
                        color: modeConfig.color,
                        weight: 6,
                        opacity: 0.95,
                        lineCap: 'round',
                        lineJoin: 'round',
                        dashArray: modeConfig.dashArray,
                      }
                    ).addTo(mapInstanceRef.current);
                    polylineSegmentsRef.current.push(segment);
                  }

                  const newPoint: RoutePoint = {
                    lat: latitude,
                    lng: longitude,
                    timestamp: Date.now(),
                    speedKmh: calculatedSpeed,
                    mode: activeMode,
                  };
                  return [...prev, newPoint];
                }
                return prev;
              } else {
                const newPoint: RoutePoint = {
                  lat: latitude,
                  lng: longitude,
                  timestamp: Date.now(),
                  speedKmh: 0,
                  mode: activeMode,
                };
                return [newPoint];
              }
            });
          },
          (err) => {
            console.warn('Watch error:', err);
          },
          {
            enableHighAccuracy: true,
            maximumAge: 1000,
          }
        );
      }
    } else {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    }

    return () => {
      clearInterval(timer);
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, [recordState, currentMode, isFollowing]);

  // 終了して旅のカードとして保存
  const handleConfirmEnd = () => {
    setShowEndModal(false);
    setRecordState('idle');

    const newTrip: TripRecord = {
      id: `trip-${Date.now()}`,
      title: `旅の記録 #${tripRecords.length + 1}`,
      date: new Date().toLocaleDateString('ja-JP', { year: 'numeric', month: 'long', day: 'numeric' }),
      coverImage: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=800&auto=format&fit=crop&q=80',
      tag: '散策・徒歩',
      distanceKm: parseFloat(distanceKm.toFixed(2)),
      durationStr: formatSeconds(elapsedTime),
      totalCost: totalCost,
      calories: calories,
      days: 1,
      spots: currentSpots,
      summary: `${formatSeconds(elapsedTime)}の活動で、${distanceKm.toFixed(2)}kmを踏破しました。次の目的地「${nextDestination.name}」`,
    };

    setTripRecords([newTrip, ...tripRecords]);
    setShowSaveSuccess(true);
    setTimeout(() => {
      setShowSaveSuccess(false);
      setActiveTab('logbook');
    }, 1500);
  };

  // メモの追加
  const handleAddSpotNote = () => {
    if (!newSpotName.trim()) return;

    const newSpot: SpotNote = {
      id: Date.now().toString(),
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      locationName: newSpotName,
      comment: newSpotComment,
      cost: newSpotCost ? parseInt(newSpotCost, 10) : undefined,
      lat: currentCoord?.lat || 35.6812,
      lng: currentCoord?.lng || 139.7671,
    };

    setCurrentSpots([newSpot, ...currentSpots]);

    if (mapInstanceRef.current && currentCoord) {
      L.marker([currentCoord.lat, currentCoord.lng], {
        icon: L.divIcon({
          className: 'spot-pin',
          html: `
            <div style="background: #e11d48; color: white; padding: 4px 8px; border-radius: 9999px; font-size: 11px; font-weight: bold; white-space: nowrap; box-shadow: 0 4px 6px rgba(0,0,0,0.3); border: 2px solid white;">
              📍 ${newSpotName}
            </div>
          `,
          iconAnchor: [30, 20],
        })
      }).addTo(mapInstanceRef.current);
    }

    setNewSpotName('');
    setNewSpotComment('');
    setNewSpotCost('');
    setShowSpotInputModal(false);
  };

  // 時分秒フォーマット (00:05:16 形式)
  const formatTimerDigits = (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const formatSeconds = (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    if (h > 0) return `${h}時間${m}分`;
    return `${m}分${s}秒`;
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-900 select-none flex flex-col font-sans">
      {/* ========================================================= */}
      {/* メイン表示エリア (マップ or 各種タブ画面) */}
      {/* ========================================================= */}
      <div className="relative flex-1 w-full overflow-hidden">
        {/* 1. 地図エリア */}
        <div
          ref={mapContainerRef}
          className={`absolute inset-0 z-0 transition-opacity duration-200 ${
            activeTab === 'map' ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
        />

        {/* マップ表示時のオーバーレイUI群 */}
        {activeTab === 'map' && (
          <>
            {/* 画面上部：YAMAP風のSOS & 地図切替ボタン */}
            <header className="absolute top-0 left-0 right-0 z-10 p-3 sm:p-4 flex items-center justify-between pointer-events-none">
              {/* 左上: YAMAP風 SOS緊急ボタン & アプリロゴ */}
              <div className="pointer-events-auto flex items-center gap-2">
                <button
                  className="w-10 h-10 rounded-full bg-rose-600 text-white font-black text-xs shadow-lg flex items-center justify-center border-2 border-white active:scale-95 transition-transform"
                  title="緊急連絡・SOS"
                  onClick={() => alert('SOS機能：現在地の座標を家族や緊急連絡先に送信します')}
                >
                  SOS
                </button>
                <div className="bg-black/75 backdrop-blur-md px-3 py-1.5 rounded-full text-white text-xs font-bold flex items-center gap-1.5 border border-white/20">
                  <Footprints className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Michiroku</span>
                </div>
              </div>

              {/* 右上: 地図切替 ＆ 目的地フラグ */}
              <div className="pointer-events-auto flex items-center gap-2">
                <div className="relative">
                  <button
                    onClick={() => setShowLayerMenu(!showLayerMenu)}
                    className="w-10 h-10 rounded-full bg-black/80 text-white backdrop-blur-md shadow-lg border border-white/20 flex items-center justify-center hover:bg-black/90 active:scale-95 transition-all"
                    title="地図レイヤー変更"
                  >
                    <Layers className="w-4 h-4 text-emerald-400" />
                  </button>
                  <button
                    onClick={() => {
                      // 簡易模擬移動：開始/停止トグル
                      if (recordState === 'recording') {
                        setRecordState('paused');
                      } else {
                        setRecordState('recording');
                      }
                    }}
                    className={`w-10 h-10 rounded-full flex items-center justify-center ${recordState === 'recording' ? 'bg-emerald-600' : 'bg-black/80'} shadow-lg border border-white/20`}
                    title="模擬移動テスト"
                  >
                    <Sparkles className="w-4 h-4 text-white" />
                  </button>

                  {showLayerMenu && (
                    <div className="absolute right-0 top-12 w-52 bg-slate-900/95 text-white rounded-2xl shadow-2xl border border-slate-700 p-2 z-50 backdrop-blur-md">
                      <div className="text-[10px] font-bold text-slate-400 px-3 py-1 uppercase">地図デザイン</div>
                      {(Object.keys(MAP_LAYERS) as Array<keyof typeof MAP_LAYERS>).map((key) => (
                        <button
                          key={key}
                          onClick={() => changeMapLayer(key)}
                          className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between ${
                            selectedLayerKey === key
                              ? 'bg-emerald-600/30 text-emerald-400 font-bold'
                              : 'text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          <span>{MAP_LAYERS[key].name}</span>
                          {selectedLayerKey === key && <span className="text-emerald-400 font-bold">✓</span>}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </header>

            {/* GPS状態表示 */}
            {gpsStatus === 'loading' && (
              <div className="absolute top-16 left-1/2 -translate-x-1/2 z-20 bg-black/90 text-white text-xs px-3.5 py-1.5 rounded-full flex items-center gap-2 shadow-lg border border-slate-700">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-400" />
                <span>現在地を取得中...</span>
              </div>
            )}

            {gpsStatus === 'denied' && (
              <div className="absolute top-16 left-4 right-4 sm:left-auto sm:right-4 sm:max-w-md z-20 bg-amber-500/95 text-white text-xs p-3 rounded-2xl flex items-center justify-between gap-2 shadow-xl backdrop-blur-md border border-amber-400">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{gpsErrorMsg}</span>
                </div>
                <button onClick={() => setGpsStatus('idle')} className="text-white/80 hover:text-white">
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* 現在地ボタン（右側フロート） */}
            <div
              className={`absolute right-4 z-20 flex flex-col items-end gap-2.5 transition-all duration-300 ${
                recordState !== 'idle'
                  ? isSheetExpanded
                    ? 'bottom-[480px]'
                    : 'bottom-[220px]'
                  : 'bottom-24'
              }`}
            >
              <button
                onClick={() => requestCurrentLocation(null, true)}
                className={`w-11 h-11 rounded-full bg-black/85 text-white backdrop-blur-md shadow-lg border border-white/20 flex items-center justify-center active:scale-95 transition-all ${
                  isFollowing ? 'text-blue-400 ring-2 ring-blue-400/50' : 'text-slate-300'
                }`}
                title="現在地に移動"
              >
                {gpsStatus === 'loading' ? (
                  <Loader2 className="w-5 h-5 animate-spin text-blue-400" />
                ) : (
                  <Navigation className={`w-5 h-5 ${isFollowing ? 'fill-blue-400 text-blue-400' : ''}`} />
                )}
              </button>
            </div>

            {/* 左側：移動手段カラーのミニ凡例（地図上） */}
            <div
              className={`absolute left-3 z-20 bg-black/75 backdrop-blur-md px-3 py-2 rounded-2xl border border-white/15 text-[10px] text-white flex flex-col gap-1 transition-all duration-300 ${
                recordState !== 'idle'
                  ? isSheetExpanded
                    ? 'bottom-[480px]'
                    : 'bottom-[220px]'
                  : 'bottom-24'
              }`}
            >
              <div className="font-bold text-neutral-400 text-[9px] uppercase tracking-wider mb-0.5">移動手段ルート</div>
              <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /><span>徒歩 (緑)</span></div>
              <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-cyan-400" /><span>自転車 (水色)</span></div>
              <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-amber-400" /><span>バス (黄)</span></div>
              <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-orange-500" /><span>車 (橙)</span></div>
              <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-purple-500" /><span>列車・電車 (紫)</span></div>
            </div>

            {/* ========================================================= */}
            {/* ★ 移動開始前（待機中）のスタートボタン */}
            {/* ========================================================= */}
            {recordState === 'idle' && (
              <div className="absolute bottom-6 left-0 right-0 z-20 px-4 pointer-events-none flex items-center justify-center">
                <div className="w-full max-w-sm pointer-events-auto flex items-center justify-between gap-3">
                  <button
                    onClick={() => setShowSpotInputModal(true)}
                    className="w-13 h-13 rounded-2xl bg-black/80 backdrop-blur-md shadow-xl border border-white/20 flex flex-col items-center justify-center text-white hover:bg-black/90 active:scale-95 transition-all"
                    title="メモ・写真"
                  >
                    <Camera className="w-4 h-4 text-rose-400" />
                    <span className="text-[9px] font-bold text-slate-300 mt-0.5">記録</span>
                  </button>

                  <button
                    onClick={() => {
                      setRecordState('recording');
                      setElapsedTime(0);
                      setDistanceKm(0);
                      setRoutePoints([]);
                      setCurrentSpots([]);
                      polylineSegmentsRef.current.forEach((seg) => mapInstanceRef.current?.removeLayer(seg));
                      polylineSegmentsRef.current = [];
                      requestCurrentLocation();
                    }}
                    className="flex-1 h-14 bg-emerald-600 hover:bg-emerald-500 text-white rounded-full shadow-2xl shadow-emerald-950 flex items-center justify-center gap-2 font-bold text-base active:scale-95 transition-all border border-emerald-400/50"
                  >
                    <Play className="w-5 h-5 fill-white" />
                    <span>活動開始 (スタート)</span>
                  </button>

                  <button
                    onClick={() => setShowSpotInputModal(true)}
                    className="w-13 h-13 rounded-2xl bg-black/80 backdrop-blur-md shadow-xl border border-white/20 flex flex-col items-center justify-center text-white hover:bg-black/90 active:scale-95 transition-all"
                    title="費用メモ"
                  >
                    <Receipt className="w-4 h-4 text-emerald-400" />
                    <span className="text-[9px] font-bold text-slate-300 mt-0.5">費用</span>
                  </button>
                </div>
              </div>
            )}

            {/* ========================================================= */}
            {/* ★ YAMAP完全再現：移動開始時の黒色ボトムダッシュボード */}
            {/* ========================================================= */}
            {recordState !== 'idle' && (
              <div
                className={`absolute bottom-0 left-0 right-0 z-30 bg-black text-white rounded-t-3xl shadow-2xl border-t border-neutral-800 transition-all duration-300 flex flex-col ${
                  isSheetExpanded ? 'h-[470px]' : 'h-[210px]'
                }`}
              >
                {/* ハンドルバー（タップで展開・折りたたみ） */}
                <div
                  onClick={() => setIsSheetExpanded(!isSheetExpanded)}
                  className="w-full pt-2 pb-1 flex flex-col items-center cursor-pointer select-none shrink-0"
                >
                  <div className="w-10 h-1 bg-neutral-600 rounded-full mb-1" />
                </div>

                <div className="px-5 pb-4 flex-1 flex flex-col justify-between overflow-hidden">
                  {/* 最上部：タイマー ＆ 移動手段予測バッジ ＆ 右上クイックツールアイコン */}
                  <div className="flex items-center justify-between shrink-0 mb-2">
                    <div className="flex items-center gap-3">
                      <div className="text-2xl sm:text-3xl font-mono font-black tracking-tight text-white flex items-baseline gap-2">
                        <span>{formatTimerDigits(elapsedTime)}</span>
                        {recordState === 'paused' && (
                          <span className="text-xs px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-400 font-bold">
                            一時停止
                          </span>
                        )}
                      </div>

                      {/* ★ 現在の移動手段のリアルタイム判定バッジ（ヒステリシス確定済み） */}
                      <div
                        onClick={() => {
                          const modes: TransportMode[] = ['walk', 'bike', 'bus', 'train', 'car', 'ferry', 'plane'];
                          const nextIdx = (modes.indexOf(currentMode) + 1) % modes.length;
                          setCurrentMode(modes[nextIdx]);
                        }}
                        className={`px-3 py-1 rounded-full border cursor-pointer flex items-center gap-1.5 transition-all text-xs ${TRANSPORT_CONFIG[currentMode].bgClass}`}
                        title="タップして移動手段を手動変更"
                      >
                        <span className="text-sm">
                          {TRANSPORT_CONFIG[currentMode].icon}
                        </span>
                        <span className="font-bold text-white text-[11px]">
                          {TRANSPORT_CONFIG[currentMode].name}
                        </span>
                        <span
                          className="w-2 h-2 rounded-full inline-block shadow-xs"
                          style={{ backgroundColor: TRANSPORT_CONFIG[currentMode].color }}
                        />
                      </div>
                    </div>

                    {/* YAMAP風の丸型機能アイコン群 */}
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setShowSpotInputModal(true)}
                        className="w-8 h-8 rounded-full bg-neutral-800 hover:bg-neutral-700 flex items-center justify-center text-neutral-300"
                        title="メモ・写真"
                      >
                        <MessageSquare className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setShowSpotInputModal(true)}
                        className="w-8 h-8 rounded-full bg-neutral-800 hover:bg-neutral-700 flex items-center justify-center text-neutral-300"
                        title="費用追加"
                      >
                        <Wallet className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setIsSheetExpanded(!isSheetExpanded)}
                        className="w-8 h-8 rounded-full bg-neutral-800 hover:bg-neutral-700 flex items-center justify-center text-neutral-300"
                        title="詳細表示切替"
                      >
                        {isSheetExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {/* 6分割ステータスメトリクス（YAMAPグリッド完全再現） */}
                  <div className="grid grid-cols-3 gap-y-3 gap-x-2 shrink-0 py-1 border-b border-neutral-800/80">
                    {/* ① 移動距離 */}
                    <div>
                      <div className="text-[11px] text-neutral-400 flex items-center gap-1">
                        <Footprints className="w-3 h-3 text-cyan-400" />
                        <span>移動距離</span>
                      </div>
                      <div className="text-lg font-mono font-bold mt-0.5">
                        {distanceKm >= 1 ? distanceKm.toFixed(2) : Math.round(distanceKm * 1000)}{' '}
                        <span className="text-xs font-normal text-neutral-400">
                          {distanceKm >= 1 ? 'km' : 'm'}
                        </span>
                      </div>
                    </div>

                    {/* ② 次の目的地までの距離 */}
                    <div>
                      <div className="text-[11px] text-neutral-400 flex items-center gap-1">
                        <Flag className="w-3 h-3 text-rose-400" />
                        <span>次の目的地</span>
                      </div>
                      <div className="text-lg font-mono font-bold mt-0.5 text-rose-400">
                        {distanceToTargetKm.toFixed(2)}{' '}
                        <span className="text-xs font-normal text-neutral-400">km</span>
                      </div>
                    </div>

                    {/* ③ 使用金額 */}
                    <div>
                      <div className="text-[11px] text-neutral-400 flex items-center gap-1">
                        <Wallet className="w-3 h-3 text-amber-400" />
                        <span>使用金額</span>
                      </div>
                      <div className="text-lg font-mono font-bold mt-0.5 text-amber-300">
                        ¥{totalCost.toLocaleString()}
                      </div>
                    </div>

                    {/* ④ 標高 */}
                    <div>
                      <div className="text-[11px] text-neutral-400 flex items-center gap-1">
                        <Activity className="w-3 h-3 text-emerald-400" />
                        <span>標高</span>
                      </div>
                      <div className="text-lg font-mono font-bold mt-0.5">
                        {currentElevation}{' '}
                        <span className="text-xs font-normal text-neutral-400">m</span>
                      </div>
                    </div>

                    {/* ⑤ カロリー */}
                    <div>
                      <div className="text-[11px] text-neutral-400 flex items-center gap-1">
                        <Flame className="w-3 h-3 text-rose-500" />
                        <span>カロリー</span>
                      </div>
                      <div className="text-lg font-mono font-bold mt-0.5">
                        {calories}{' '}
                        <span className="text-xs font-normal text-neutral-400">kcal</span>
                      </div>
                    </div>

                    {/* ⑥ 速度 ＆ 現在の移動手段カラー */}
                    <div>
                      <div className="text-[11px] text-neutral-400 flex items-center gap-1">
                        <Navigation2 className="w-3 h-3 text-purple-400" />
                        <span>現在速度</span>
                      </div>
                      <div className="text-lg font-mono font-bold mt-0.5 flex items-center gap-1.5">
                        <span
                          className="w-2.5 h-2.5 rounded-full inline-block"
                          style={{ backgroundColor: TRANSPORT_CONFIG[currentMode].color }}
                        />
                        <span>{currentSpeedKmh.toFixed(1)}</span>
                        <span className="text-xs font-normal text-neutral-400">km/h</span>
                      </div>
                    </div>
                  </div>

                  {/* 展開時のみ表示される下部エリア（日出/日没 ＆ 標高・速度グラフ） */}
                  {isSheetExpanded && (
                    <div className="flex-1 flex flex-col justify-between py-2 overflow-hidden">
                      {/* 日没・目的地までの予想到着 */}
                      <div className="flex items-center justify-between text-[11px] text-neutral-400 px-1 py-1">
                        <div className="flex items-center gap-1.5">
                          <Sunset className="w-3.5 h-3.5 text-amber-400" />
                          <span>日没まで残り <strong className="text-white font-mono">01:47</strong></span>
                        </div>
                        <div className="flex items-center gap-2 font-mono">
                          <span>日の出 <strong className="text-white">05:31</strong></span>
                          <span>/</span>
                          <span>日没 <strong className="text-white">17:17</strong></span>
                        </div>
                      </div>

                      {/* 時間に対する速度変化グラフ（y: 速度 km/h, x: 時間） */}
                      <div className="bg-neutral-950 rounded-2xl border border-neutral-800 p-2.5 flex-1 flex flex-col justify-between my-1">
                        <div className="flex items-center justify-between text-[10px] text-neutral-400">
                          <div className="flex items-center gap-1.5 font-bold text-neutral-300">
                            <TrendingUp className="w-3.5 h-3.5 text-cyan-400" />
                            <span>速度変化グラフ（傾き＝加速度）</span>
                          </div>
                          <span className="font-mono text-cyan-400 font-bold">
                            最高 {Math.max(currentSpeedKmh, routePoints.length > 0 ? Math.max(...routePoints.map(p => p.speedKmh)) : 0).toFixed(1)} km/h
                          </span>
                        </div>

                        {/* 速度変化グリッドチャート (SVG描画) */}
                        <div className="h-16 w-full relative flex items-end">
                          {/* y軸目盛りライン */}
                          <div className="absolute inset-0 grid grid-rows-3 grid-cols-6 border-b border-neutral-800 pointer-events-none opacity-40">
                            {[...Array(18)].map((_, i) => (
                              <div key={i} className="border-t border-r border-neutral-700/50" />
                            ))}
                          </div>

                          {/* 速度カーブ */}
                          {routePoints.length >= 2 ? (
                            <svg className="w-full h-full" preserveAspectRatio="none" viewBox="0 0 100 40">
                              <defs>
                                <linearGradient id="speedGradient" x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.4" />
                                  <stop offset="100%" stopColor="#06b6d4" stopOpacity="0.0" />
                                </linearGradient>
                              </defs>
                              {/* 塗りつぶし領域 */}
                              <polygon
                                points={`0,40 ${routePoints
                                  .slice(-30) // 直近30点
                                  .map((p, idx, arr) => {
                                    const x = (idx / (arr.length - 1)) * 100;
                                    const maxS = Math.max(30, ...arr.map((a) => a.speedKmh));
                                    const y = 40 - (Math.min(p.speedKmh, maxS) / maxS) * 35;
                                    return `${x},${y}`;
                                  })
                                  .join(' ')} 100,40`}
                                fill="url(#speedGradient)"
                              />
                              {/* 速度折れ線 */}
                              <polyline
                                fill="none"
                                stroke="#22d3ee"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                points={routePoints
                                  .slice(-30)
                                  .map((p, idx, arr) => {
                                    const x = (idx / (arr.length - 1)) * 100;
                                    const maxS = Math.max(30, ...arr.map((a) => a.speedKmh));
                                    const y = 40 - (Math.min(p.speedKmh, maxS) / maxS) * 35;
                                    return `${x},${y}`;
                                  })
                                  .join(' ')}
                              />
                            </svg>
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[10px] text-neutral-500 font-mono">
                              移動を開始すると速度と加速度の波形が表示されます
                            </div>
                          )}
                        </div>

                        <div className="flex justify-between text-[9px] text-neutral-500 font-mono px-1">
                          <span>0:00 (スタート)</span>
                          <span>{formatTimerDigits(Math.floor(elapsedTime / 2))}</span>
                          <span>{formatTimerDigits(elapsedTime)} (現在)</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 最下部操作ボタン：設定アイコン ＋ 「一時停止」 ＋ 「終了」 */}
                  <div className="flex items-center gap-3 pt-2 shrink-0">
                    <button
                      onClick={() => setShowSpotInputModal(true)}
                      className="w-12 h-12 rounded-full bg-neutral-800 hover:bg-neutral-700 flex items-center justify-center text-neutral-300 shrink-0 border border-neutral-700 active:scale-95 transition-transform"
                      title="設定・スポット"
                    >
                      <Settings className="w-5 h-5" />
                    </button>

                    {/* 一時停止 / 再開ボタン */}
                    {recordState === 'recording' ? (
                      <button
                        onClick={() => setRecordState('paused')}
                        className="flex-1 h-12 rounded-full bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-white font-bold text-sm flex items-center justify-center gap-2 active:scale-95 transition-transform"
                      >
                        <Pause className="w-4 h-4 fill-white" />
                        <span>一時停止</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => setRecordState('recording')}
                        className="flex-1 h-12 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm flex items-center justify-center gap-2 active:scale-95 transition-transform"
                      >
                        <Play className="w-4 h-4 fill-white" />
                        <span>再開</span>
                      </button>
                    )}

                    {/* 終了ボタン（白背景黒文字のYAMAPスタイル） */}
                    <button
                      onClick={() => setShowEndModal(true)}
                      className="flex-1 h-12 rounded-full bg-white hover:bg-neutral-200 text-black font-black text-sm flex items-center justify-center gap-1.5 active:scale-95 transition-transform shadow-lg"
                    >
                      <Square className="w-3.5 h-3.5 fill-black" />
                      <span>終了</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {/* 2. 「道録帳（旅の記録カード一覧）」タブ画面 */}
        {activeTab === 'logbook' && (
          <div className="absolute inset-0 bg-slate-50 overflow-y-auto p-4 sm:p-6 pb-20">
            <div className="max-w-2xl mx-auto space-y-5">
              <div className="flex items-center justify-between pt-2">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2">
                    <Feather className="w-6 h-6 text-emerald-600" />
                    <span>道録帳（旅の記録）</span>
                  </h1>
                  <p className="text-xs text-slate-500 mt-0.5">
                    あなたが歩いた旅の足跡とストーリーカード
                  </p>
                </div>
                <div className="px-3 py-1 bg-emerald-100 text-emerald-800 rounded-full text-xs font-bold">
                  {tripRecords.length}件の記録
                </div>
              </div>

              {/* 旅の記録カード一覧 */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {tripRecords.map((trip) => (
                  <div
                    key={trip.id}
                    onClick={() => setSelectedTripDetail(trip)}
                    className="bg-white rounded-3xl overflow-hidden shadow-sm hover:shadow-xl border border-slate-200 hover:border-emerald-300 transition-all cursor-pointer group flex flex-col"
                  >
                    <div className="relative h-44 w-full bg-slate-200 overflow-hidden">
                      <img
                        src={trip.coverImage}
                        alt={trip.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/20" />
                      <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/50 backdrop-blur-md text-white text-[10px] font-bold">
                        {trip.tag}
                      </span>
                      <span className="absolute bottom-2.5 right-3 text-[11px] text-white/90 font-mono">
                        {trip.date}
                      </span>
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                      <div>
                        <h3 className="font-bold text-slate-900 text-base group-hover:text-emerald-600 transition-colors line-clamp-1">
                          {trip.title}
                        </h3>
                        <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                          {trip.summary}
                        </p>
                      </div>

                      <div className="pt-2 border-t border-slate-100 grid grid-cols-3 gap-2 text-center text-slate-700">
                        <div className="bg-slate-50 p-2 rounded-xl">
                          <div className="text-[9px] text-slate-400 font-bold uppercase">距離</div>
                          <div className="text-xs font-bold font-mono text-slate-800 mt-0.5">{trip.distanceKm} km</div>
                        </div>
                        <div className="bg-slate-50 p-2 rounded-xl">
                          <div className="text-[9px] text-slate-400 font-bold uppercase">時間</div>
                          <div className="text-xs font-bold font-mono text-slate-800 mt-0.5">{trip.durationStr}</div>
                        </div>
                        <div className="bg-slate-50 p-2 rounded-xl">
                          <div className="text-[9px] text-slate-400 font-bold uppercase">費用</div>
                          <div className="text-xs font-bold font-mono text-rose-600 mt-0.5">¥{trip.totalCost.toLocaleString()}</div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 3. 「旅の予定」タブ画面 */}
        {activeTab === 'plan' && (
          <div className="absolute inset-0 bg-slate-50 overflow-y-auto p-4 sm:p-6 pb-20">
            <div className="max-w-xl mx-auto space-y-5">
              <div className="pt-2">
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2">
                  <Calendar className="w-6 h-6 text-emerald-600" />
                  <span>旅の予定・チェックポイント</span>
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  確実に行くチェックポイントと、行けたら行くサブポイント
                </p>
              </div>

              {/* 次の予定カード */}
              <div className="bg-white rounded-3xl p-5 shadow-sm border border-slate-200 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-1 bg-amber-100 text-amber-800 text-xs font-bold rounded-full">
                    現在設定中の目的地
                  </span>
                  <button className="text-xs text-emerald-600 font-bold hover:underline flex items-center gap-1">
                    <Plus className="w-3.5 h-3.5" /> 目的地を変更
                  </button>
                </div>
                <h3 className="font-bold text-slate-800 text-base">{nextDestination.name}</h3>

                <div className="space-y-3 relative before:absolute before:left-3 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
                  <div className="relative pl-7 text-xs">
                    <span className="absolute left-1.5 top-1 w-3 h-3 rounded-full bg-rose-500 ring-4 ring-white" />
                    <div className="font-bold text-slate-800 flex items-center justify-between">
                      <span>甘酒茶屋 (名物力餅)</span>
                      <span className="text-slate-400 font-mono">12:30 予定</span>
                    </div>
                    <div className="text-slate-500">現在地から約 {distanceToTargetKm.toFixed(2)} km</div>
                  </div>

                  <div className="relative pl-7 text-xs">
                    <span className="absolute left-1.5 top-1 w-3 h-3 rounded-full bg-amber-400 ring-4 ring-white" />
                    <div className="font-bold text-slate-800 flex items-center justify-between">
                      <span>旧街道一里塚 (サブポイント)</span>
                      <span className="text-amber-600 font-mono">立ち寄り</span>
                    </div>
                    <div className="text-slate-500">歴史スポットで写真撮影</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 4. 「健康・統計」タブ画面 */}
        {activeTab === 'stats' && (
          <div className="absolute inset-0 bg-slate-50 overflow-y-auto p-4 sm:p-6 pb-20">
            <div className="max-w-xl mx-auto space-y-5">
              <div className="pt-2">
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2">
                  <Activity className="w-6 h-6 text-emerald-600" />
                  <span>健康・歩数・速度統計</span>
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  万歩計・移動速度・カロリー消費データ
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="bg-white p-4 rounded-3xl border border-slate-200 shadow-sm">
                  <div className="text-[11px] font-bold text-slate-400 uppercase">本日の推定歩数</div>
                  <div className="text-2xl font-bold text-slate-800 font-mono mt-1">
                    {Math.round(distanceKm * 1400)} <span className="text-xs font-normal">歩</span>
                  </div>
                  <div className="text-[10px] text-emerald-600 font-semibold mt-1">目標 10,000歩まであと少し</div>
                </div>

                <div className="bg-white p-4 rounded-3xl border border-slate-200 shadow-sm">
                  <div className="text-[11px] font-bold text-slate-400 uppercase">消費カロリー</div>
                  <div className="text-2xl font-bold text-emerald-600 font-mono mt-1">
                    {calories} <span className="text-xs font-normal">kcal</span>
                  </div>
                  <div className="text-[10px] text-slate-400 mt-1">おにぎり約 {(calories / 150).toFixed(1)}個分</div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ========================================================= */}
      {/* 画面下部の固定ボトムメニュー（活動中は非表示にしてYAMAPダッシュボードを全面表示） */}
      {/* ========================================================= */}
      {recordState === 'idle' && (
        <nav className="h-16 bg-white/95 backdrop-blur-md border-t border-slate-200 px-6 flex items-center justify-around shrink-0 z-30 shadow-lg">
          <button
            onClick={() => setActiveTab('map')}
            className={`flex flex-col items-center justify-center gap-1 py-1 transition-all ${
              activeTab === 'map' ? 'text-emerald-600 scale-105' : 'text-slate-400 hover:text-slate-600'
            }`}
          >
            <Compass className={`w-5 h-5 ${activeTab === 'map' ? 'stroke-[2.5]' : ''}`} />
            <span className="text-[10px] font-bold">地図</span>
          </button>

          <button
            onClick={() => setActiveTab('logbook')}
            className={`flex flex-col items-center justify-center gap-1 py-1 transition-all relative ${
              activeTab === 'logbook' ? 'text-emerald-600 scale-105' : 'text-slate-400 hover:text-slate-600'
            }`}
          >
            <div className="relative">
              <Feather className={`w-5 h-5 ${activeTab === 'logbook' ? 'stroke-[2.5]' : ''}`} />
              <Footprints className="w-2.5 h-2.5 absolute -left-1 -bottom-0.5 text-emerald-500" />
            </div>
            <span className="text-[10px] font-bold">旅の記録</span>
          </button>

          <button
            onClick={() => setActiveTab('plan')}
            className={`flex flex-col items-center justify-center gap-1 py-1 transition-all ${
              activeTab === 'plan' ? 'text-emerald-600 scale-105' : 'text-slate-400 hover:text-slate-600'
            }`}
          >
            <Calendar className={`w-5 h-5 ${activeTab === 'plan' ? 'stroke-[2.5]' : ''}`} />
            <span className="text-[10px] font-bold">予定</span>
          </button>

          <button
            onClick={() => setActiveTab('stats')}
            className={`flex flex-col items-center justify-center gap-1 py-1 transition-all ${
              activeTab === 'stats' ? 'text-emerald-600 scale-105' : 'text-slate-400 hover:text-slate-600'
            }`}
          >
            <Activity className={`w-5 h-5 ${activeTab === 'stats' ? 'stroke-[2.5]' : ''}`} />
            <span className="text-[10px] font-bold">健康・分析</span>
          </button>
        </nav>
      )}

      {/* ========================================================= */}
      {/* 旅の記録詳細モーダル */}
      {/* ========================================================= */}
      {selectedTripDetail && (
        <div className="absolute inset-0 z-50 bg-black/60 backdrop-blur-sm flex justify-center items-end sm:items-center p-0 sm:p-4">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl max-w-xl w-full max-h-[90vh] overflow-y-auto shadow-2xl flex flex-col animate-in fade-in slide-in-from-bottom-5">
            <div className="relative h-52 w-full bg-slate-800 shrink-0">
              <img
                src={selectedTripDetail.coverImage}
                alt={selectedTripDetail.title}
                className="w-full h-full object-cover brightness-75"
              />
              <button
                onClick={() => setSelectedTripDetail(null)}
                className="absolute top-4 right-4 w-9 h-9 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/70 backdrop-blur-md transition-all"
              >
                <X className="w-5 h-5" />
              </button>
              <div className="absolute bottom-4 left-5 right-5 text-white">
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/90 text-[10px] font-bold tracking-wider uppercase">
                  {selectedTripDetail.tag}
                </span>
                <h2 className="text-xl sm:text-2xl font-bold mt-1 tracking-tight drop-shadow-md">
                  {selectedTripDetail.title}
                </h2>
                <div className="text-xs text-white/80 mt-0.5 flex items-center gap-2">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>{selectedTripDetail.date}</span>
                </div>
              </div>
            </div>

            <div className="p-5 sm:p-6 space-y-6">
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5 bg-slate-50 p-3.5 rounded-2xl border border-slate-200 text-center">
                <div className="p-1">
                  <div className="text-[10px] font-bold text-slate-400 uppercase">総距離</div>
                  <div className="text-base font-bold text-slate-800 font-mono mt-0.5">
                    {selectedTripDetail.distanceKm} <span className="text-[10px] font-normal">km</span>
                  </div>
                </div>
                <div className="p-1">
                  <div className="text-[10px] font-bold text-slate-400 uppercase">総時間</div>
                  <div className="text-base font-bold text-slate-800 font-mono mt-0.5">
                    {selectedTripDetail.durationStr}
                  </div>
                </div>
                <div className="p-1">
                  <div className="text-[10px] font-bold text-slate-400 uppercase">かかった費用</div>
                  <div className="text-base font-bold text-rose-600 font-mono mt-0.5">
                    ¥{selectedTripDetail.totalCost.toLocaleString()}
                  </div>
                </div>
                <div className="p-1">
                  <div className="text-[10px] font-bold text-slate-400 uppercase">日数</div>
                  <div className="text-base font-bold text-slate-800 font-mono mt-0.5">
                    {selectedTripDetail.days} <span className="text-[10px] font-normal">日</span>
                  </div>
                </div>
                <div className="p-1">
                  <div className="text-[10px] font-bold text-slate-400 uppercase">消費カロリー</div>
                  <div className="text-base font-bold text-emerald-600 font-mono mt-0.5">
                    {selectedTripDetail.calories} <span className="text-[10px] font-normal">kcal</span>
                  </div>
                </div>
              </div>

              {/* 移動ルートタイムライン */}
              <div>
                <h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-emerald-600" />
                  <span>移動ルートと滞在時間</span>
                </h3>
                <div className="space-y-3 relative before:absolute before:left-3 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
                  <div className="relative pl-7 text-xs">
                    <span className="absolute left-1.5 top-1 w-3 h-3 rounded-full bg-emerald-500 ring-4 ring-white" />
                    <div className="font-bold text-slate-800">11:30 出発</div>
                    <div className="text-slate-500">徒歩で散策開始</div>
                  </div>
                  {selectedTripDetail.spots.map((spot) => (
                    <div key={spot.id} className="relative pl-7 text-xs">
                      <span className="absolute left-1.5 top-1 w-3 h-3 rounded-full bg-rose-500 ring-4 ring-white" />
                      <div className="font-bold text-slate-800">{spot.time} {spot.locationName}</div>
                      <div className="text-slate-500">{spot.comment} {spot.cost && `(費用: ¥${spot.cost.toLocaleString()})`}</div>
                    </div>
                  ))}
                  <div className="relative pl-7 text-xs">
                    <span className="absolute left-1.5 top-1 w-3 h-3 rounded-full bg-blue-500 ring-4 ring-white" />
                    <div className="font-bold text-slate-800">ゴール</div>
                    <div className="text-slate-500">旅の記録を完了</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-200">
              <button
                onClick={() => setSelectedTripDetail(null)}
                className="w-full py-3 bg-slate-800 hover:bg-slate-900 text-white rounded-xl font-bold text-sm shadow-md transition-colors"
              >
                一覧に戻る
              </button>
            </div>
          </div>
        </div>
      )}

      {/* スポットメモ・費用投下モーダル */}
      {showSpotInputModal && (
        <div className="absolute inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 text-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-neutral-800 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold flex items-center gap-2">
                <Camera className="w-5 h-5 text-rose-500" />
                <span>いまの場所を記録する</span>
              </h3>
              <button onClick={() => setShowSpotInputModal(false)} className="text-neutral-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3.5">
              <div>
                <label className="text-[11px] font-bold text-neutral-400 uppercase">場所・店名</label>
                <input
                  type="text"
                  placeholder="例: クラーク亭、道の駅、展望台"
                  value={newSpotName}
                  onChange={(e) => setNewSpotName(e.target.value)}
                  className="w-full mt-1 px-3.5 py-2.5 rounded-xl bg-neutral-800 border border-neutral-700 text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-neutral-400 uppercase">感想・食べたものメモ</label>
                <textarea
                  rows={3}
                  placeholder="例: ハンバーグランチが美味しかった！景色が最高。"
                  value={newSpotComment}
                  onChange={(e) => setNewSpotComment(e.target.value)}
                  className="w-full mt-1 px-3.5 py-2.5 rounded-xl bg-neutral-800 border border-neutral-700 text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-neutral-400 uppercase">費用 (円) ※任意</label>
                <input
                  type="number"
                  placeholder="例: 1350"
                  value={newSpotCost}
                  onChange={(e) => setNewSpotCost(e.target.value)}
                  className="w-full mt-1 px-3.5 py-2.5 rounded-xl bg-neutral-800 border border-neutral-700 text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  onClick={() => setShowSpotInputModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 font-bold text-xs"
                >
                  キャンセル
                </button>
                <button
                  onClick={handleAddSpotNote}
                  className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md"
                >
                  地図に記録する
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 終了確認ダイアログ */}
      {showEndModal && (
        <div className="absolute inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-neutral-900 border border-neutral-800 rounded-3xl max-w-sm w-full p-6 shadow-2xl text-white animate-in fade-in zoom-in-95">
            <h3 className="text-lg font-bold text-center mb-1">活動を終了しますか？</h3>
            <p className="text-xs text-neutral-400 text-center mb-5">
              記録を完了して、道録帳の旅カードとして保存します。
            </p>

            <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-4 mb-6 flex justify-around text-center">
              <div>
                <div className="text-[10px] text-neutral-400 font-bold uppercase">活動時間</div>
                <div className="text-base font-bold text-white font-mono mt-0.5">{formatTimerDigits(elapsedTime)}</div>
              </div>
              <div className="w-px h-8 bg-neutral-800" />
              <div>
                <div className="text-[10px] text-neutral-400 font-bold uppercase">総距離</div>
                <div className="text-base font-bold text-emerald-400 font-mono mt-0.5">{distanceKm.toFixed(2)} km</div>
              </div>
              <div className="w-px h-8 bg-neutral-800" />
              <div>
                <div className="text-[10px] text-neutral-400 font-bold uppercase">費用</div>
                <div className="text-base font-bold text-amber-400 font-mono mt-0.5">¥{totalCost.toLocaleString()}</div>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => setShowEndModal(false)}
                className="flex-1 py-3 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 font-bold text-sm transition-colors"
              >
                続ける
              </button>
              <button
                onClick={handleConfirmEnd}
                className="flex-1 py-3 rounded-xl bg-white hover:bg-neutral-200 text-black font-black text-sm shadow-md transition-colors"
              >
                終了してカード保存
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
