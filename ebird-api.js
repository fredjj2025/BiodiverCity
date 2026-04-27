/**
 * eBird API 数据获取模块
 * 用于从eBird获取城市绿地历年鸟类种类数据
 */

class eBirdAPI {
    constructor() {
        this.apiKey = 'hm8mvmv0vn74'; // eBird API密钥
        this.baseUrl = 'https://api.ebird.org/v2';
        this.cache = new Map(); // 缓存API响应数据
    }

    /**
     * 获取指定地区的鸟类观察记录
     * @param {string} regionCode - 地区代码 (如: CN-11 代表北京)
     * @param {number} days - 获取最近多少天的数据 (1-30)
     * @param {boolean} includeProvisional - 是否包含临时记录
     * @returns {Promise} API响应数据
     */
    async getRecentObservations(regionCode, days = 30, includeProvisional = true) {
        const cacheKey = `recent_${regionCode}_${days}_${includeProvisional}`;
        
        // 检查缓存
        if (this.cache.has(cacheKey)) {
            console.log('从缓存获取数据:', cacheKey);
            return this.cache.get(cacheKey);
        }

        const url = `${this.baseUrl}/data/obs/${regionCode}/recent`;
        const params = new URLSearchParams({
            back: days,
            includeProvisional: includeProvisional,
            fmt: 'json'
        });

        try {
            const response = await this.makeRequest(`${url}?${params}`);
            this.cache.set(cacheKey, response);
            return response;
        } catch (error) {
            console.error('获取近期观察记录失败:', error);
            throw error;
        }
    }

    /**
     * 获取指定地区某一天的历史鸟类数据
     * ⚠️ eBird historic 端点格式: /data/obs/{regionCode}/historic/{year}/{month}/{day}
     *    只支持单日查询，不支持日期范围
     * @param {string} regionCode - 地区代码 (如: CN-44 广东省)
     * @param {number} year  - 年份 (如: 2024)
     * @param {number} month - 月份 (1-12)
     * @param {number} day   - 日期 (1-31)
     * @returns {Promise} 当日历史观察数据
     */
    async getHistoricalObservations(regionCode, year, month, day) {
        const cacheKey = `historical_${regionCode}_${year}_${month}_${day}`;
        
        if (this.cache.has(cacheKey)) {
            return this.cache.get(cacheKey);
        }

        // 正确端点格式: /historic/{year}/{month}/{day}
        const url = `${this.baseUrl}/data/obs/${regionCode}/historic/${year}/${month}/${day}`;
        const params = new URLSearchParams({ fmt: 'json' });
        
        try {
            const response = await this.makeRequest(`${url}?${params}`);
            this.cache.set(cacheKey, response);
            return response;
        } catch (error) {
            console.error('获取历史观察记录失败:', error);
            throw error;
        }
    }

    /**
     * 获取指定地区某个月的历史鸟类数据（按月汇总，自动按天请求）
     * @param {string} regionCode - 地区代码 (如: CN-44)
     * @param {number} year  - 年份
     * @param {number} month - 月份 (1-12)
     * @returns {Promise} 当月历史观察数据合集
     */
    async getMonthlyHistoricalObservations(regionCode, year, month) {
        const cacheKey = `monthly_${regionCode}_${year}_${month}`;
        if (this.cache.has(cacheKey)) {
            return this.cache.get(cacheKey);
        }
        
        // 采样策略：每月取3天（1日、15日、28日）减少请求次数
        const sampleDays = [1, 15, 28];
        const allObservations = [];
        
        for (const day of sampleDays) {
            try {
                const daily = await this.getHistoricalObservations(regionCode, year, month, day);
                if (Array.isArray(daily)) {
                    allObservations.push(...daily);
                }
                await new Promise(resolve => setTimeout(resolve, 500));
            } catch (e) {
                console.warn(`${year}/${month}/${day} 数据获取失败，跳过`);
            }
        }
        
        this.cache.set(cacheKey, allObservations);
        return allObservations;
    }

    /**
     * 获取指定地点周围的热点地区
     * @param {number} lat - 纬度
     * @param {number} lng - 经度
     * @param {number} dist - 搜索半径 (公里)
     * @returns {Promise} 热点地区列表
     */
    async getNearbyHotspots(lat, lng, dist = 25) {
        const cacheKey = `hotspots_${lat}_${lng}_${dist}`;
        
        if (this.cache.has(cacheKey)) {
            return this.cache.get(cacheKey);
        }

        const url = `${this.baseUrl}/ref/hotspot/geo`;
        const params = new URLSearchParams({
            lat: lat,
            lng: lng,
            dist: dist,
            fmt: 'json'
        });

        try {
            const response = await this.makeRequest(`${url}?${params}`);
            this.cache.set(cacheKey, response);
            return response;
        } catch (error) {
            console.error('获取附近热点失败:', error);
            throw error;
        }
    }

    /**
     * 获取指定热点的鸟类清单
     * @param {string} locId - 热点位置ID
     * @param {number} days - 最近多少天的数据
     * @returns {Promise} 鸟类清单数据
     */
    async getHotspotSpecies(locId, days = 30) {
        const cacheKey = `species_${locId}_${days}`;
        
        if (this.cache.has(cacheKey)) {
            return this.cache.get(cacheKey);
        }

        const url = `${this.baseUrl}/data/obs/${locId}/recent`;
        const params = new URLSearchParams({
            back: days,
            fmt: 'json'
        });

        try {
            const response = await this.makeRequest(`${url}?${params}`);
            this.cache.set(cacheKey, response);
            return response;
        } catch (error) {
            console.error('获取热点物种失败:', error);
            throw error;
        }
    }

    /**
     * 发送HTTP请求的通用方法
     * @param {string} url - 请求URL
     * @returns {Promise} 响应数据
     */
    async makeRequest(url) {
        const headers = {
            'X-eBirdApiToken': this.apiKey,
            'Accept': 'application/json'
        };

        try {
            const response = await fetch(url, { headers });
            
            if (!response.ok) {
                throw new Error(`HTTP错误! 状态: ${response.status}`);
            }
            
            return await response.json();
        } catch (error) {
            console.error('API请求失败:', error);
            throw error;
        }
    }

    /**
     * 分析鸟类数据，统计物种数量
     * @param {Array} observations - 观察记录数组
     * @returns {Object} 统计结果
     */
    analyzeSpeciesData(observations) {
        if (!Array.isArray(observations)) {
            return { totalSpecies: 0, speciesList: [], locationStats: {} };
        }

        const speciesSet = new Set();
        const locationStats = {};
        const speciesDetails = {};

        observations.forEach(obs => {
            // 统计物种
            speciesSet.add(obs.sciName);
            
            // 记录物种详细信息
            if (!speciesDetails[obs.sciName]) {
                speciesDetails[obs.sciName] = {
                    sciName: obs.sciName,
                    comName: obs.comName,
                    count: 0,
                    locations: new Set(),
                    firstSeen: obs.obsDt,
                    lastSeen: obs.obsDt
                };
            }
            
            speciesDetails[obs.sciName].count++;
            speciesDetails[obs.sciName].locations.add(obs.locName);
            
            // 更新最早和最晚观察时间
            if (obs.obsDt < speciesDetails[obs.sciName].firstSeen) {
                speciesDetails[obs.sciName].firstSeen = obs.obsDt;
            }
            if (obs.obsDt > speciesDetails[obs.sciName].lastSeen) {
                speciesDetails[obs.sciName].lastSeen = obs.obsDt;
            }

            // 统计地点
            if (!locationStats[obs.locName]) {
                locationStats[obs.locName] = {
                    name: obs.locName,
                    species: new Set(),
                    observations: 0
                };
            }
            locationStats[obs.locName].species.add(obs.sciName);
            locationStats[obs.locName].observations++;
        });

        // 转换物种详细信息
        const speciesList = Object.values(speciesDetails).map(species => ({
            ...species,
            locations: Array.from(species.locations)
        }));

        // 转换地点统计信息
        const locationStatsArray = Object.values(locationStats).map(loc => ({
            ...loc,
            speciesCount: loc.species.size,
            species: undefined // 移除Set对象
        }));

        return {
            totalSpecies: speciesSet.size,
            speciesList: speciesList.sort((a, b) => b.count - a.count),
            locationStats: locationStatsArray.sort((a, b) => b.speciesCount - a.speciesCount),
            rawObservations: observations.filter(obs => obs.howMany && obs.howMany > 0).length
        };
    }

    /**
     * 获取年度鸟类数据对比
     * @param {string} regionCode - 地区代码
     * @param {Array<number>} years - 年份数组
     * @returns {Promise} 年度对比数据
     */
    async getYearlyComparison(regionCode, years) {
        const yearlyData = {};
        
        for (const year of years) {
            try {
                const startDate = `${year}-01-01`;
                const endDate = `${year}-12-31`;
                
                console.log(`获取${year}年数据...`);
                const observations = await this.getHistoricalObservations(regionCode, startDate, endDate);
                const analysis = this.analyzeSpeciesData(observations);
                
                yearlyData[year] = {
                    year: year,
                    totalSpecies: analysis.totalSpecies,
                    totalObservations: analysis.rawObservations,
                    topSpecies: analysis.speciesList.slice(0, 10),
                    topLocations: analysis.locationStats.slice(0, 5)
                };
                
                // 添加延迟避免API限制
                await new Promise(resolve => setTimeout(resolve, 1000));
                
            } catch (error) {
                console.error(`获取${year}年数据失败:`, error);
                yearlyData[year] = {
                    year: year,
                    totalSpecies: 0,
                    totalObservations: 0,
                    error: error.message
                };
            }
        }
        
        return yearlyData;
    }

    /**
     * 清除缓存
     */
    clearCache() {
        this.cache.clear();
        console.log('缓存已清除');
    }

    /**
     * 获取缓存信息
     * @returns {Object} 缓存统计信息
     */
    getCacheInfo() {
        return {
            cacheSize: this.cache.size,
            cacheKeys: Array.from(this.cache.keys())
        };
    }
}

// 导出eBirdAPI类供其他模块使用
if (typeof module !== 'undefined' && module.exports) {
    module.exports = eBirdAPI;
} else {
    window.eBirdAPI = eBirdAPI;
}