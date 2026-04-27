// ==================== 数据管理器 ====================
// 负责管理绿地生物多样性数据，处理重复记录和榜单更新
// 数据源：优先从腾讯云函数 SCF 获取飞书多维表格数据，localStorage 作为本地缓存

class DataManager {
    constructor() {
        // 优先从飞书云函数加载数据，localStorage 作为兜底
        this.greenSpaceData = this._loadFromLocal() || {};
        this.rankingData = [];
        this.isLoadingFromSCF = false;
        this._initFromSCF();
    }

    /**
     * 从 localStorage 兜底加载（SCF 不可用时）
     */
    _loadFromLocal() {
        try {
            const savedData = localStorage.getItem('greenSpaceData');
            return savedData ? JSON.parse(savedData) : null;
        } catch (error) {
            console.error('加载本地数据失败:', error);
            return null;
        }
    }

    /**
     * 页面加载时从腾讯云函数获取飞书数据
     */
    async _initFromSCF() {
        if (this.isLoadingFromSCF) return;
        this.isLoadingFromSCF = true;

        try {
            if (typeof window.feishuService === 'undefined') {
                console.warn('飞书服务未加载，跳过 SCF 初始化');
                this.isLoadingFromSCF = false;
                return;
            }

            const scfData = await window.feishuService.fetchData();

            if (scfData && scfData.rankings && scfData.rankings.length > 0) {
                // 用云函数数据覆盖本地数据
                const remoteData = window.feishuService.transformToDataManager(scfData);
                this.greenSpaceData = remoteData;
                console.log(`✅ 从飞书云函数加载了 ${scfData.rankings.length} 条绿地数据`);
            } else {
                console.log('ℹ️ 云函数返回空数据（飞书表格暂无数据，请先录入）');
            }
        } catch (error) {
            console.error('❌ 从云函数加载数据失败:', error);
        } finally {
            this.isLoadingFromSCF = false;
        }

        // 更新榜单
        this.updateRankingData();
        
        // 通知前端 SCF 数据已加载，触发榜单重新渲染
        if (typeof window.renderFeishuRanking === 'function') {
            window.renderFeishuRanking();
        }
    }

    /**
     * 手动刷新云函数数据（用户可触发）
     */
    async refreshFromSCF() {
        window.feishuService.clearCache();
        await this._initFromSCF();
    }

    // 保存数据到本地存储
    saveData() {
        try {
            localStorage.setItem('greenSpaceData', JSON.stringify(this.greenSpaceData));
        } catch (error) {
            console.error('保存数据失败:', error);
        }
    }

    /**
     * 强制从云函数重新加载数据（覆盖本地）
     * 解决飞书表格更新后本地数据不同步的问题
     */
    async reloadFromFeishu() {
        window.feishuService.clearCache();
        await this._initFromSCF();
    }

    // 处理文献记录提交
    processLiteratureRecord(recordData) {
        const {
            locationName,
            observationDate,
            speciesCategory,
            speciesCount,
            area,
            source
        } = recordData;

        // 标准化绿地名称（去除空格和特殊字符，统一格式）
        const normalizedName = this.normalizeGreenSpaceName(locationName);
        
        // 检查是否已存在相同绿地记录
        if (!this.greenSpaceData[normalizedName]) {
            // 新建绿地记录
            this.greenSpaceData[normalizedName] = {
                name: locationName,
                normalizedName: normalizedName,
                records: [],
                summary: {
                    totalSpecies: 0,
                    birds: 0,
                    insects: 0,
                    plants: 0,
                    mammals: 0,
                    reptiles: 0,
                    amphibians: 0,
                    fish: 0,
                    area: 0,
                    lastUpdated: new Date().toISOString()
                }
            };
        }

        // 检查是否重复记录（相同绿地、相同年份、相同物种类别）
        const existingRecord = this.greenSpaceData[normalizedName].records.find(record => 
            record.year === this.getYearFromDate(observationDate) &&
            record.category === speciesCategory
        );

        if (existingRecord) {
            // 如果是重复记录，比较物种数量，取最大值
            if (parseInt(speciesCount) > parseInt(existingRecord.speciesCount)) {
                existingRecord.speciesCount = speciesCount;
                existingRecord.source = source;
                existingRecord.updatedAt = new Date().toISOString();
            }
            // 如果物种数量相同或更小，不更新
        } else {
            // 新增记录
            const newRecord = {
                id: this.generateId(),
                category: speciesCategory,
                speciesCount: parseInt(speciesCount),
                year: this.getYearFromDate(observationDate),
                source: source,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            };

            this.greenSpaceData[normalizedName].records.push(newRecord);
        }

        // 更新面积信息（如果提供了面积数据）
        if (area && area > 0) {
            this.greenSpaceData[normalizedName].summary.area = parseInt(area);
        }

        // 重新计算汇总数据
        this.updateGreenSpaceSummary(normalizedName);

        // 保存数据
        this.saveData();

        // 更新榜单数据
        this.updateRankingData();

        return {
            success: true,
            message: existingRecord ? '记录已更新（取最大值）' : '记录添加成功',
            greenSpace: this.greenSpaceData[normalizedName]
        };
    }

    // 标准化绿地名称
    normalizeGreenSpaceName(name) {
        return name.trim()
            .toLowerCase()
            .replace(/[^\w\u4e00-\u9fa5]/g, '')
            .replace(/\s+/g, '');
    }

    // 从日期获取年份
    getYearFromDate(dateString) {
        return new Date(dateString).getFullYear();
    }

    // 生成唯一ID
    generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    }

    // 更新绿地汇总数据
    updateGreenSpaceSummary(normalizedName) {
        const greenSpace = this.greenSpaceData[normalizedName];
        const summary = {
            totalSpecies: 0,
            birds: 0,
            insects: 0,
            plants: 0,
            mammals: 0,
            reptiles: 0,
            amphibians: 0,
            fish: 0,
            area: greenSpace.summary.area,
            lastUpdated: new Date().toISOString()
        };

        // 按物种类别汇总最新数据（取最近年份的最大值）
        const categoryData = {};
        
        greenSpace.records.forEach(record => {
            if (!categoryData[record.category] || 
                record.year > categoryData[record.category].year ||
                (record.year === categoryData[record.category].year && 
                 record.speciesCount > categoryData[record.category].speciesCount)) {
                categoryData[record.category] = {
                    speciesCount: record.speciesCount,
                    year: record.year
                };
            }
        });

        // 计算各类别物种数量
        Object.keys(categoryData).forEach(category => {
            const data = categoryData[category];
            summary.totalSpecies += data.speciesCount;
            
            switch (category) {
                case 'bird':
                    summary.birds = data.speciesCount;
                    break;
                case 'insect':
                    summary.insects = data.speciesCount;
                    break;
                case 'plant':
                    summary.plants = data.speciesCount;
                    break;
                case 'mammal':
                    summary.mammals = data.speciesCount;
                    break;
                case 'reptile':
                    summary.reptiles = data.speciesCount;
                    break;
                case 'amphibian':
                    summary.amphibians = data.speciesCount;
                    break;
                case 'fish':
                    summary.fish = data.speciesCount;
                    break;
            }
        });

        greenSpace.summary = summary;
    }

    // 更新榜单数据
    updateRankingData() {
        this.rankingData = Object.values(this.greenSpaceData)
            .filter(greenSpace => greenSpace.summary.totalSpecies > 0)
            .map(greenSpace => ({
                name: greenSpace.name,
                species: greenSpace.summary.totalSpecies,
                birds: greenSpace.summary.birds,
                insects: greenSpace.summary.insects,
                plants: greenSpace.summary.plants,
                trees: Math.floor(greenSpace.summary.plants * 0.3), // 估算树木数量
                duration: this.calculateDuration(greenSpace.records),
                area: greenSpace.summary.area,
                source: this.getLatestSource(greenSpace.records),
                year: this.getLatestYear(greenSpace.records)
            }))
            .sort((a, b) => b.species - a.species); // 按物种总数降序排列
    }

    // 计算记录持续时间（年数）
    calculateDuration(records) {
        if (records.length === 0) return 1;
        
        const years = records.map(record => record.year);
        const minYear = Math.min(...years);
        const maxYear = Math.max(...years);
        
        return Math.max(1, maxYear - minYear + 1);
    }

    // 获取最新数据来源
    getLatestSource(records) {
        if (records.length === 0) return "[用户提交]";
        
        const latestRecord = records.reduce((latest, current) => 
            current.year > latest.year ? current : latest
        );
        
        return latestRecord.source || "[用户提交]";
    }

    // 获取最新年份
    getLatestYear(records) {
        if (records.length === 0) return new Date().getFullYear();
        
        return Math.max(...records.map(record => record.year));
    }

    // 获取榜单数据
    getRankingData(type = 'overall', startYear = 2020, endYear = new Date().getFullYear()) {
        return this.rankingData.filter(item => 
            item.year >= startYear && item.year <= endYear
        );
    }

    // 获取所有绿地数据
    getAllGreenSpaces() {
        return this.greenSpaceData;
    }

    // 根据名称获取特定绿地数据
    getGreenSpaceByName(name) {
        const normalizedName = this.normalizeGreenSpaceName(name);
        return this.greenSpaceData[normalizedName];
    }

    // 清除所有数据（用于测试）
    clearAllData() {
        this.greenSpaceData = {};
        this.rankingData = [];
        localStorage.removeItem('greenSpaceData');
    }
}

// 创建全局数据管理器实例
window.dataManager = new DataManager();