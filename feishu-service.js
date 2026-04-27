/**
 * 飞书云函数服务层
 * 封装对腾讯云函数 SCF 的调用，从飞书多维表格获取绿地生物多样性数据
 * 云函数地址：https://1331766198-iqf9kvvt01.ap-guangzhou.tencentscf.com
 */

class FeishuService {
    constructor() {
        // 腾讯云函数公网地址（函数 URL，公网 HTTPS）
        this.scfUrl = 'https://1331766198-iqf9kvvt01.ap-guangzhou.tencentscf.com';

        // localStorage 缓存键
        this.CACHE_KEY = 'feishu_scf_cache';
        this.CACHE_TTL = 5 * 60 * 1000; // 5 分钟缓存

        // 飞书表格字段名映射（云函数 transformer.js 中的标准化字段名）
        this.fields = {
            name: 'name',          // 绿地名称
            city: 'city',          // 城市
            type: 'type',          // 绿地类型
            birds: 'birds',        // 鸟类种数
            insects: 'insects',    // 昆虫种数
            plants: 'plants',       // 植物种数
            trees: 'trees',        // 乔木种数
            duration: 'duration',  // 持续性(年)
            area: 'area',          // 面积(ha)
            source: 'source',      // 数据来源
            lng: 'lng',            // 经度
            lat: 'lat'             // 纬度
        };
    }

    /**
     * 从缓存读取数据（优先使用，过期时间 5 分钟）
     */
    _getCache() {
        try {
            const cached = localStorage.getItem(this.CACHE_KEY);
            if (!cached) return null;
            const { data, timestamp } = JSON.parse(cached);
            if (Date.now() - timestamp > this.CACHE_TTL) {
                localStorage.removeItem(this.CACHE_KEY);
                return null;
            }
            return data;
        } catch {
            return null;
        }
    }

    /**
     * 写入缓存
     */
    _setCache(data) {
        try {
            localStorage.setItem(this.CACHE_KEY, JSON.stringify({
                data,
                timestamp: Date.now()
            }));
        } catch (e) {
            console.warn('缓存写入失败:', e);
        }
    }

    /**
     * 清除缓存
     */
    clearCache() {
        localStorage.removeItem(this.CACHE_KEY);
        console.log('飞书数据缓存已清除');
    }

    /**
     * 调用云函数获取数据
     * @param {object} params - 查询参数
     * @param {string} params.type - 榜单类型: overall | birds | plants | insects
     * @param {string} params.city - 城市筛选（可选）
     * @param {string} params.year - 年份筛选（可选）
     * @returns {Promise<object>} 云函数返回的标准化数据
     */
    async fetchData(params = {}) {
        // 1. 优先从本地缓存读取
        const cached = this._getCache();
        if (cached && !params.city && !params.year) {
            console.log('使用本地缓存数据（5分钟内有效）');
            return cached;
        }

        // 2. 构建查询参数
        const queryParams = new URLSearchParams();
        if (params.type) queryParams.set('type', params.type);
        if (params.city) queryParams.set('city', params.city);
        if (params.year) queryParams.set('year', params.year);

        const url = `${this.scfUrl}?${queryParams.toString()}`;
        console.log('调用云函数:', url);

        try {
            const response = await fetch(url, {
                method: 'GET',
                headers: { 'Content-Type': 'application/json' }
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            const data = await response.json();
            console.log('云函数返回数据:', data);

            // 3. 缓存结果（无筛选条件时缓存全量数据）
            if (!params.city && !params.year) {
                this._setCache(data);
            }

            return data;

        } catch (error) {
            console.error('❌ 云函数调用失败:', error);

            // 4. 网络错误时尝试读取过期缓存（作为兜底）
            try {
                const expiredCache = localStorage.getItem(this.CACHE_KEY);
                if (expiredCache) {
                    const { data } = JSON.parse(expiredCache);
                    console.warn('使用过期缓存数据作为兜底');
                    return data;
                }
            } catch (e) { /* ignore */ }

            // 5. 完全无法获取数据时返回空数据（让页面显示默认数据）
            return {
                updated: null,
                total: 0,
                rankings: [],
                error: error.message
            };
        }
    }

    /**
     * 获取榜单数据
     * @param {string} type - 榜单类型: overall | birds | plants | insects
     * @returns {Promise<Array>} 绿地列表
     */
    async getRankings(type = 'overall') {
        const data = await this.fetchData({ type });
        return data.rankings || [];
    }

    /**
     * 获取地图标注点
     * @returns {Promise<Array>} 带坐标的绿地列表
     */
    async getMapMarkers() {
        const data = await this.fetchData();
        if (!data.rankings) return [];

        // 过滤出有有效坐标的绿地
        return data.rankings.filter(item =>
            item.location &&
            item.location.lng != null &&
            item.location.lat != null
        ).map(item => ({
            name: item.name,
            city: item.city,
            type: item.type,
            lng: item.location.lng,
            lat: item.location.lat,
            species: item.species,
            birds: item.species?.birds || 0,
            plants: item.species?.plants || 0,
            insects: item.species?.insects || 0,
            source: item.source
        }));
    }

    /**
     * 获取城市列表（去重）
     */
    async getCities() {
        const data = await this.fetchData();
        const cities = [...new Set((data.rankings || []).map(r => r.city).filter(Boolean))];
        return cities.sort();
    }

    /**
     * 将云函数数据转换为 data-manager 兼容格式
     */
    transformToDataManager(data) {
        const result = {};
        (data.rankings || []).forEach(item => {
            const key = item.name;
            result[key] = {
                name: item.name,
                records: [{
                    category: 'bird',
                    speciesCount: item.species?.birds || 0,
                    year: item.year || new Date().getFullYear(),
                    source: item.source
                }, {
                    category: 'plant',
                    speciesCount: item.species?.plants || 0,
                    year: item.year || new Date().getFullYear(),
                    source: item.source
                }, {
                    category: 'insect',
                    speciesCount: item.species?.insects || 0,
                    year: item.year || new Date().getFullYear(),
                    source: item.source
                }],
                summary: {
                    totalSpecies: item.species?.total || 0,
                    birds: item.species?.birds || 0,
                    insects: item.species?.insects || 0,
                    plants: item.species?.plants || 0,
                    area: item.area || 0,
                    lastUpdated: data.updated || new Date().toISOString()
                }
            };
        });
        return result;
    }
}

// 全局单例
window.feishuService = new FeishuService();
