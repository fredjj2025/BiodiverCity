/**
 * eBird数据集成模块
 * 将eBird API数据集成到城市绿地生物多样性网站中
 */

class eBirdIntegration {
    constructor() {
        this.ebirdAPI = new eBirdAPI();
        this.isLoading = false;
        this.currentData = null;
        
        // 北京主要绿地的坐标信息
        this.greenSpaces = {
            '中央公园': { lat: 39.915, lng: 116.404, regionCode: 'CN-11' },
            '西山绿地': { lat: 39.935, lng: 116.184, regionCode: 'CN-11' },
            '南湖生态园': { lat: 39.845, lng: 116.304, regionCode: 'CN-11' },
            '北城森林公园': { lat: 39.985, lng: 116.504, regionCode: 'CN-11' },
            '东郊湿地': { lat: 39.875, lng: 116.524, regionCode: 'CN-11' }
        };
    }

    /**
     * 初始化eBird数据集成
     */
    init() {
        // 确保DOM完全加载后再初始化
        const initEBird = () => {
            // 检查是否已存在eBird区域
            if (!document.getElementById('ebird-data')) {
                this.createEBirdSection();
            }
            this.bindEvents();
            console.log('eBird数据集成模块已初始化');
            
            // 保存实例引用以便后续访问
            window.ebirdIntegration = this;
        };

        if (document.readyState === 'complete' || document.readyState === 'interactive') {
            initEBird();
        } else {
            document.addEventListener('DOMContentLoaded', initEBird);
        }
    }

    /**
     * 创建eBird数据展示区域
     */
    createEBirdSection() {
        const main = document.querySelector('main');
        const speciesSection = document.getElementById('species');
        
        // 创建eBird数据区域
        const ebirdSection = document.createElement('section');
        ebirdSection.id = 'ebird-data';
        ebirdSection.innerHTML = this.getEBirdHTML();
        
        // 在物种多样性区域后插入eBird区域
        main.insertBefore(ebirdSection, speciesSection.nextSibling);
        
        // 添加样式
        this.addEBirdStyles();
    }

    /**
     * 获取eBird区域HTML内容
     */
    getEBirdHTML() {
        return `
            <h2>eBird 鸟类数据分析</h2>
            <div class="ebird-controls">
                <div class="control-group">
                    <label for="location-input">绿地名称:</label>
                    <input type="text" id="location-input" class="ebird-input" placeholder="请输入绿地名称">
                    <button id="add-location" class="ebird-btn small">添加</button>
                </div>

                <div class="control-group">
                    <label for="data-range">数据范围:</label>
                    <select id="data-range" class="ebird-select">
                        <option value="7">最近7天</option>
                        <option value="30" selected>最近30天</option>
                        <option value="90">最近3个月</option>
                    </select>
                </div>

                <div class="control-group">
                    <label for="year-comparison">年度对比:</label>
                    <select id="year-comparison" class="ebird-select">
                        <option value="">选择对比年份</option>
                        <option value="2023,2024">2023 vs 2024</option>
                        <option value="2022,2023,2024">2022-2024</option>
                        <option value="2021,2022,2023,2024">2021-2024</option>
                    </select>
                </div>

                <button id="fetch-ebird-data" class="ebird-btn">获取数据</button>
                <button id="clear-cache" class="ebird-btn secondary">清除缓存</button>
            </div>

            <div id="ebird-loading" class="loading-indicator" style="display: none;">
                <div class="spinner"></div>
                <p>正在从eBird获取数据，请稍候...</p>
            </div>

            <div id="ebird-results" class="ebird-results" style="display: none;">
                <div class="results-summary">
                    <div class="summary-card">
                        <h3>总计物种数</h3>
                        <div class="summary-number" id="total-species">0</div>
                    </div>
                    <div class="summary-card">
                        <h3>观察记录数</h3>
                        <div class="summary-number" id="total-observations">0</div>
                    </div>
                    <div class="summary-card">
                        <h3>热点地区数</h3>
                        <div class="summary-number" id="total-hotspots">0</div>
                    </div>
                </div>

                <div class="results-tabs">
                    <button class="tab-btn active" data-tab="species-list">物种清单</button>
                    <button class="tab-btn" data-tab="location-stats">地点统计</button>
                    <button class="tab-btn" data-tab="yearly-trend">年度趋势</button>
                </div>

                <div id="species-list" class="tab-content active">
                    <h3>鸟类物种清单</h3>
                    <div class="species-table-container">
                        <table id="species-table" class="ebird-table">
                            <thead>
                                <tr>
                                    <th>中文名</th>
                                    <th>学名</th>
                                    <th>观察次数</th>
                                    <th>观察地点数</th>
                                    <th>首次观察</th>
                                    <th>最近观察</th>
                                </tr>
                            </thead>
                            <tbody></tbody>
                        </table>
                    </div>
                </div>

                <div id="location-stats" class="tab-content">
                    <h3>观察地点统计</h3>
                    <div class="location-table-container">
                        <table id="location-table" class="ebird-table">
                            <thead>
                                <tr>
                                    <th>地点名称</th>
                                    <th>物种数量</th>
                                    <th>观察记录数</th>
                                </tr>
                            </thead>
                            <tbody></tbody>
                        </table>
                    </div>
                </div>

                <div id="yearly-trend" class="tab-content">
                    <h3>年度趋势分析</h3>
                    <div id="trend-chart" class="trend-chart">
                        <p>选择年度对比选项并获取数据以查看趋势图</p>
                    </div>
                </div>
            </div>

            <div class="data-source">
                <p>数据来源: <a href="https://ebird.org" target="_blank">eBird - Cornell Lab of Ornithology</a></p>
                <p>最后更新: <span id="last-update">未获取数据</span></p>
            </div>
        `;
    }

    /**
     * 绑定事件处理
     */
    bindEvents() {
        // 添加绿地按钮事件
        document.getElementById('add-location').addEventListener('click', () => {
            const locationName = document.getElementById('location-input').value.trim();
            if (!locationName) {
                alert('请输入绿地名称');
                return;
            }
            
            // 添加到绿地列表
            this.greenSpaces[locationName] = {
                lat: null,
                lng: null,
                regionCode: 'CN-11' // 默认北京地区代码
            };
            
            alert(`绿地"${locationName}"已添加，请在地图上点击选择位置`);
            
            // 启用地图点击选择位置
            this.enableLocationSelection(locationName);
        });
        
        // 获取数据按钮事件
        document.getElementById('fetch-ebird-data').addEventListener('click', () => {
            const location = document.getElementById('location-input').value.trim();
            const days = document.getElementById('data-range').value;
            
            if (!location) {
                alert('请输入或选择绿地');
                return;
            }
            
            // 检查绿地是否有坐标
            if (!this.greenSpaces[location] || !this.greenSpaces[location].lat) {
                alert('请先在地图上为该绿地选择位置');
                return;
            }
            
            this.fetchEBirdData(location, days);
        });
        
        document.getElementById('clear-cache').addEventListener('click', () => {
            localStorage.removeItem('ebirdData');
            alert('缓存已清除');
        });
    }
    
    /**
     * 启用地图点击选择位置功能
     */
    enableLocationSelection(locationName) {
        const map = document.getElementById('map-container');
        map.style.cursor = 'pointer';
        
        const clickHandler = (e) => {
            const lat = e.latlng.lat;
            const lng = e.latlng.lng;
            
            // 更新绿地坐标
            this.greenSpaces[locationName] = {
                lat: lat,
                lng: lng,
                regionCode: 'CN-11'
            };
            
            alert(`绿地"${locationName}"的位置已设置为: 纬度 ${lat.toFixed(4)}, 经度 ${lng.toFixed(4)}`);
            
            // 移除事件监听
            map.style.cursor = '';
            map.off('click', clickHandler);
        };
        
        // 添加地图点击事件
        map.on('click', clickHandler);
    }
    
    /**
     * 从eBird获取数据
     */
    async fetchEBirdData(location, days) {
        // 委托给 ebird-functions.js 中扩展的方法
        if (typeof this.fetchData === 'function') {
            await this.fetchData();
        } else {
            console.log(`获取${location}的${days}天数据`);
        }
    }
    
    /**
     * 添加eBird样式
     */
    addEBirdStyles() {
        // eBird模块样式已在主样式表中定义，此处可添加模块特有样式
        if (!document.getElementById('ebird-extra-styles')) {
            const style = document.createElement('style');
            style.id = 'ebird-extra-styles';
            style.textContent = `
                /* eBird模块增强样式 */
                .ebird-controls {
                    display: flex;
                    flex-wrap: wrap;
                    gap: 1rem;
                    padding: 1rem;
                    background: #f8f9fa;
                    border-radius: 8px;
                    margin-bottom: 1rem;
                }
                
                .control-group {
                    display: flex;
                    align-items: center;
                    gap: 0.5rem;
                }
                
                .control-group label {
                    font-weight: 500;
                    color: #333;
                }
                
                .ebird-input, .ebird-select {
                    padding: 0.5rem;
                    border: 1px solid #ddd;
                    border-radius: 4px;
                    font-size: 0.9rem;
                }
                
                .ebird-btn {
                    background: #2e7d32;
                    color: white;
                    border: none;
                    padding: 0.5rem 1rem;
                    border-radius: 4px;
                    cursor: pointer;
                    transition: background 0.3s;
                }
                
                .ebird-btn:hover {
                    background: #1b5e20;
                }
                
                .ebird-btn.secondary {
                    background: #666;
                }
                
                .ebird-btn.secondary:hover {
                    background: #444;
                }
                
                .ebird-btn.small {
                    padding: 0.3rem 0.6rem;
                    font-size: 0.8rem;
                }
                
                .loading-indicator {
                    text-align: center;
                    padding: 2rem;
                }
                
                .spinner {
                    width: 40px;
                    height: 40px;
                    border: 4px solid #e8f5e9;
                    border-top-color: #2e7d32;
                    border-radius: 50%;
                    animation: spin 1s linear infinite;
                    margin: 0 auto 1rem;
                }
                
                @keyframes spin {
                    to { transform: rotate(360deg); }
                }
                
                .results-summary {
                    display: grid;
                    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
                    gap: 1rem;
                    margin-bottom: 1.5rem;
                }
                
                .summary-card {
                    background: linear-gradient(135deg, #e8f5e9 0%, #c8e6c9 100%);
                    padding: 1.5rem;
                    border-radius: 8px;
                    text-align: center;
                }
                
                .summary-card h3 {
                    margin: 0 0 0.5rem 0;
                    font-size: 0.9rem;
                    color: #1b5e20;
                }
                
                .summary-number {
                    font-size: 2rem;
                    font-weight: bold;
                    color: #2e7d32;
                }
                
                .species-table-container, .location-table-container {
                    max-height: 400px;
                    overflow-y: auto;
                    border: 1px solid #ddd;
                    border-radius: 8px;
                }
                
                .ebird-table {
                    width: 100%;
                    border-collapse: collapse;
                }
                
                .ebird-table th {
                    background: #2e7d32;
                    color: white;
                    padding: 0.75rem;
                    text-align: left;
                    position: sticky;
                    top: 0;
                }
                
                .ebird-table td {
                    padding: 0.75rem;
                    border-bottom: 1px solid #eee;
                }
                
                .ebird-table tr:hover td {
                    background: #f5f5f5;
                }
                
                .trend-chart {
                    padding: 1rem;
                    background: #f8f9fa;
                    border-radius: 8px;
                }
                
                .trend-chart .positive {
                    color: #2e7d32;
                }
                
                .trend-chart .negative {
                    color: #c62828;
                }
            `;
            document.head.appendChild(style);
        }
    }
}