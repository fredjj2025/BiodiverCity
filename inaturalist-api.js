/**
 * iNaturalist 数据集成模块
 * 获取昆虫、植物、两栖/哺乳动物等物种观察数据
 * API文档: https://api.inaturalist.org/v2/docs/
 */

class INaturalistIntegration {
    constructor() {
        // ⚠️ 使用 v1 API：更稳定，字段更完整，无需额外 fields 参数
        this.baseUrl = 'https://api.inaturalist.org/v1';
        this.defaultParams = {
            per_page: 50,
            order: 'desc',
            order_by: 'observed_on'
        };
        // 常用分类ID
        this.taxonIds = {
            birds: 3,           // Aves (鸟类)
            insects: 47158,     // Insects (昆虫)
            plants: 47126,      // Plants (植物)
            mammals: 40151,     // Mammals (哺乳动物)
            amphibians: 20978,   // Amphibians (两栖动物)
            reptiles: 26036,     // Reptiles (爬行动物)
            fungi: 47170,       // Fungi (真菌)
            arachnids: 47155    // Arachnids (蜘蛛)
        };
    }

    /**
     * 通用请求方法
     */
    async fetch(endpoint, params = {}) {
        const queryString = new URLSearchParams({
            ...this.defaultParams,
            ...params
        }).toString();
        
        const url = `${this.baseUrl}${endpoint}?${queryString}`;
        
        try {
            const response = await fetch(url);
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            return await response.json();
        } catch (error) {
            console.error('iNaturalist API Error:', error);
            throw error;
        }
    }

    /**
     * 按地理位置获取观察记录
     * @param {number} lat - 纬度
     * @param {number} lng - 经度
     * @param {number} radius - 半径（公里）
     * @param {object} options - 其他筛选条件
     */
    async getObservationsByLocation(lat, lng, radius = 10, options = {}) {
        const params = {
            lat,
            lng,
            radius,   // ⚠️ v1 API radius 只接受纯数字（公里），不加 "km"
            ...options
        };
        return this.fetch('/observations', params);
    }

    /**
     * 按地点名称搜索观察记录
     * @param {string} placeName - 地点名称
     * @param {object} options - 其他筛选条件
     */
    async searchObservations(placeName, options = {}) {
        const params = {
            place_name: placeName,
            ...options
        };
        return this.fetch('/observations', params);
    }

    /**
     * 获取某地区的物种统计
     * @param {number} lat - 纬度
     * @param {number} lng - 经度
     * @param {number} radius - 半径（公里）
     * @param {number} taxonId - 分类ID（可选）
     */
    async getSpeciesCounts(lat, lng, radius = 10, taxonId = null) {
        const params = {
            lat,
            lng,
            radius,   // ⚠️ v1 只接受纯数字
            per_page: 0
        };
        
        // 添加分类过滤
        if (taxonId) {
            params.taxon_id = taxonId;
        }
        
        return this.fetch('/observations/species_counts', params);
    }

    /**
     * 获取特定物种的观察记录
     * @param {number} taxonId - 分类ID
     * @param {object} options - 其他筛选条件
     */
    async getTaxaObservations(taxonId, options = {}) {
        const params = {
            taxon_id: taxonId,
            ...options
        };
        return this.fetch('/observations', params);
    }

    /**
     * 搜索物种
     * @param {string} query - 搜索关键词
     * @param {number} taxonId - 限定分类ID（可选）
     */
    async searchTaxa(query, taxonId = null) {
        const params = { q: query };
        if (taxonId) {
            params.taxon_id = taxonId;
        }
        return this.fetch('/taxa/autocomplete', params);
    }

    /**
     * 获取地点信息
     * @param {number} placeId - 地点ID
     */
    async getPlace(placeId) {
        return this.fetch(`/places/${placeId}`);
    }

    /**
     * 搜索附近地点
     * @param {number} lat - 纬度
     * @param {number} lng - 经度
     */
    async findNearbyPlaces(lat, lng) {
        const params = { lat, lng };
        return this.fetch('/places/nearby', params);
    }

    /**
     * 获取热门观察记录（全球）
     * @param {number} days - 最近天数
     */
    async getRecentObservations(days = 7) {
        const date = new Date();
        date.setDate(date.getDate() - days);
        const dateStr = date.toISOString().split('T')[0];
        
        return this.fetch('/observations', {
            observed_on: dateStr,
            per_page: 30
        });
    }

    /**
     * 获取观察记录统计（按月份）
     * @param {number} lat - 纬度
     * @param {number} lng - 经度
     * @param {number} radius - 半径（公里）
     */
    async getMonthlyStats(lat, lng, radius = 10) {
        return this.fetch('/observations', {
            lat,
            lng,
            radius,   // ⚠️ v1 只接受纯数字
            per_page: 0
        });
    }

    /**
     * 获取分类下的物种列表
     * @param {number} taxonId - 分类ID
     * @param {number} limit - 返回数量
     */
    async getTaxaChildren(taxonId, limit = 20) {
        return this.fetch(`/taxa/${taxonId}`, {
            per_page: limit
        });
    }

    /**
     * 将 iNaturalist 观察数据转换为标准化格式
     * @param {object} observation - iNaturalist 观察记录
     */
    transformObservation(observation) {
        return {
            id: observation.id,
            speciesName: observation.species_guess || observation.observable_name || '未知物种',
            scientificName: observation.taxon?.name || '',
            chineseName: observation.taxon?.preferred_common_name || '',
            category: this.getCategoryFromTaxon(observation.taxon),
            location: observation.place_name || '未知地点',
            lat: observation.geojson?.coordinates?.[1] || observation.latitude,
            lng: observation.geojson?.coordinates?.[0] || observation.longitude,
            date: observation.observed_on,
            count: observation.observation_field_values?.length || observation.num_identification_agreements || 1,
            photos: observation.photos?.map(p => ({
                url: p.url.replace('/square.', '/medium.'),
                thumbnail: p.url
            })) || [],
            user: observation.user?.name || observation.user?.login || '匿名',
            description: observation.description || '',
            captive: observation.captive || false
        };
    }

    /**
     * 根据分类获取物种类别
     */
    getCategoryFromTaxon(taxon) {
        if (!taxon) return 'other';
        const ancestorIds = taxon.ancestor_ids || [];
        
        if (ancestorIds.includes(this.taxonIds.birds)) return 'bird';
        if (ancestorIds.includes(this.taxonIds.insects)) return 'insect';
        if (ancestorIds.includes(this.taxonIds.plants)) return 'plant';
        if (ancestorIds.includes(this.taxonIds.mammals)) return 'mammal';
        if (ancestorIds.includes(this.taxonIds.amphibians)) return 'amphibian';
        if (ancestorIds.includes(this.taxonIds.reptiles)) return 'reptile';
        if (ancestorIds.includes(this.taxonIds.fungi)) return 'fungi';
        if (ancestorIds.includes(this.taxonIds.arachnids)) return 'arachnid';
        
        return 'other';
    }

    /**
     * 将 iNaturalist 物种数据转换为标准化格式
     * @param {object} taxon - iNaturalist 物种记录
     */
    transformTaxon(taxon) {
        return {
            id: taxon.id,
            name: taxon.name,
            chineseName: taxon.preferred_common_name || taxon.common_name || '',
            rank: taxon.rank,
            iconicName: taxon.iconic_taxon_name,
            wikipediaSummary: taxon.wikipedia_summary || '',
            observationCount: taxon.observations_count || 0,
            taxonPhotos: taxon.taxon_photos?.[0]?.photo?.url || ''
        };
    }
}

// 导出实例
const inat = new INaturalistIntegration();

// 常用预设查询
const INaturalistPresets = {
    // 福田红树林生态公园坐标
    futianMangrove: {
        lat: 22.5329,
        lng: 114.0261,
        name: '福田红树林生态公园'
    },
    
    // 深圳湾公园坐标
    shenzhenBay: {
        lat: 22.4850,
        lng: 113.9600,
        name: '深圳湾公园'
    },
    
    // 香港米埔湿地
    maiPo: {
        lat: 22.4867,
        lng: 114.0361,
        name: '米埔自然保护区'
    }
};

// 物种类别配置
const CategoryConfig = {
    bird: {
        icon: '🐦',
        name: '鸟类',
        color: '#4CAF50',
        taxonId: 3
    },
    insect: {
        icon: '🦋',
        name: '昆虫',
        color: '#FF9800',
        taxonId: 47158
    },
    plant: {
        icon: '🌿',
        name: '植物',
        color: '#8BC34A',
        taxonId: 47126
    },
    mammal: {
        icon: '🦊',
        name: '哺乳动物',
        color: '#9C27B0',
        taxonId: 40151
    },
    amphibian: {
        icon: '🐸',
        name: '两栖动物',
        color: '#00BCD4',
        taxonId: 20978
    },
    reptile: {
        icon: '🦎',
        name: '爬行动物',
        color: '#795548',
        taxonId: 26036
    },
    fungi: {
        icon: '🍄',
        name: '真菌',
        color: '#607D8B',
        taxonId: 47170
    },
    arachnid: {
        icon: '🕷️',
        name: '蜘蛛',
        color: '#3F51B5',
        taxonId: 47155
    },
    other: {
        icon: '🔬',
        name: '其他',
        color: '#9E9E9E',
        taxonId: null
    }
};
