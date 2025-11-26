// ==================== 全局变量 ====================
let map;
let marker;
let currentRecordType = null; // 当前选择的记录类型

// ==================== 记录类别选择功能 ====================
function selectCategory(type) {
    currentRecordType = type;
    
    // 隐藏类别选择界面
    document.getElementById('category-selection').style.display = 'none';
    
    // 显示记录表单
    document.getElementById('record-form').style.display = 'block';
    
    // 根据类型显示/隐藏相关字段
    if (type === 'observation') {
        // 观察记录：显示照片上传，隐藏文献信息
        document.getElementById('photo-section').style.display = 'block';
        document.getElementById('literature-section').style.display = 'none';
        
        // 修改必填字段
        setRequiredFields(['observer-name', 'observation-date', 'location-name', 'species-category']);
        
        // 修改部分字段标签和提示
        document.querySelector('label[for="observation-date"]').innerHTML = '观察日期 <span class="required">*</span>';
        document.getElementById('observation-date').valueAsDate = new Date(); // 设置为今天
        
    } else if (type === 'literature') {
        // 文献记录：隐藏照片上传，显示文献信息
        document.getElementById('photo-section').style.display = 'none';
        document.getElementById('literature-section').style.display = 'block';
        
        // 修改必填字段
        setRequiredFields(['observer-name', 'location-name', 'species-category', 'literature-title', 'literature-file']);
        
        // 修改部分字段标签和提示
        document.querySelector('label[for="observation-date"]').innerHTML = '记录日期';
        document.getElementById('observation-date').valueAsDate = new Date(); // 设置为今天（录入日期）
    }
    
    // 滚动到表单顶部
    document.getElementById('record-form').scrollIntoView({ behavior: 'smooth' });
}

function backToSelection() {
    // 显示类别选择界面
    document.getElementById('category-selection').style.display = 'block';
    
    // 隐藏记录表单
    document.getElementById('record-form').style.display = 'none';
    
    // 重置表单
    document.getElementById('record-form').reset();
    document.getElementById('photo-preview').innerHTML = '';
    document.getElementById('literature-file-preview').innerHTML = '';
    
    // 清除当前记录类型
    currentRecordType = null;
    
    // 滚动到页面顶部
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// 设置必填字段
function setRequiredFields(fields) {
    // 清除所有required属性
    document.querySelectorAll('input[required], select[required]').forEach(input => {
        input.removeAttribute('required');
    });
    
    // 设置新的必填字段
    fields.forEach(fieldId => {
        const input = document.getElementById(fieldId);
        if (input) {
            input.setAttribute('required', 'required');
        }
    });
}

// 初始化天地图
function initMap() {
    try {
        // 创建地图实例（深圳市中心坐标）
        map = new T.Map('map-container');
        map.centerAndZoom(new T.LngLat(114.0579, 22.5431), 12);

        // 添加地图点击事件
        map.addEventListener("click", function(e) {
            const lnglat = e.lnglat;
            
            // 更新坐标输入框
            document.getElementById('longitude').value = lnglat.lng.toFixed(6);
            document.getElementById('latitude').value = lnglat.lat.toFixed(6);
            
            // 清除之前的标记
            if (marker) {
                map.removeOverLay(marker);
            }
            
            // 添加新标记
            marker = new T.Marker(lnglat);
            map.addOverLay(marker);
        });
    } catch (error) {
        console.log('地图初始化失败，可能是API密钥问题');
        document.getElementById('map-container').innerHTML = 
            '<p style="text-align: center; padding: 50px; color: #666;">地图加载失败，请手动输入经纬度</p>';
    }
}

// ==================== 照片预览功能 ====================
function previewPhotos(input) {
    const previewContainer = document.getElementById('photo-preview');
    previewContainer.innerHTML = ''; // 清空之前的预览
    
    if (input.files) {
        Array.from(input.files).forEach((file, index) => {
            // 验证文件类型
            if (!file.type.startsWith('image/')) {
                alert('请选择图片文件');
                return;
            }
            
            // 验证文件大小（5MB限制）
            if (file.size > 5 * 1024 * 1024) {
                alert('图片文件大小不能超过5MB');
                return;
            }
            
            // 创建文件读取器
            const reader = new FileReader();
            reader.onload = function(e) {
                // 创建照片预览元素
                const photoItem = document.createElement('div');
                photoItem.className = 'photo-item';
                photoItem.innerHTML = `
                    <img src="${e.target.result}" alt="预览图片">
                    <button type="button" class="photo-remove" onclick="removePhoto(${index})">×</button>
                `;
                previewContainer.appendChild(photoItem);
            };
            reader.readAsDataURL(file);
        });
    }
}

// ==================== 文献文件预览功能 ====================
function previewLiteratureFile(input) {
    const previewContainer = document.getElementById('literature-file-preview');
    previewContainer.innerHTML = ''; // 清空之前的预览
    
    if (input.files && input.files[0]) {
        const file = input.files[0];
        
        // 验证文件类型
        if (file.type !== 'application/pdf') {
            alert('请选择PDF文件');
            input.value = '';
            return;
        }
        
        // 验证文件大小（20MB限制）
        if (file.size > 20 * 1024 * 1024) {
            alert('PDF文件大小不能超过20MB');
            input.value = '';
            return;
        }
        
        // 创建文件预览元素
        const fileItem = document.createElement('div');
        fileItem.style.cssText = `
            display: flex; align-items: center; padding: 1rem; 
            background: #f7fafc; border: 1px solid #e2e8f0; 
            border-radius: 8px; margin-top: 1rem;
        `;
        
        const fileSize = (file.size / 1024 / 1024).toFixed(2);
        fileItem.innerHTML = `
            <div style="flex: 1;">
                <div style="font-weight: 500; color: #2d3748;">📄 ${file.name}</div>
                <div style="font-size: 0.9rem; color: #718096; margin-top: 0.25rem;">
                    PDF文件 • ${fileSize} MB
                </div>
            </div>
            <button type="button" onclick="removeLiteratureFile()" 
                    style="background: #e53e3e; color: white; border: none; 
                           border-radius: 4px; padding: 0.5rem 1rem; cursor: pointer;">
                删除
            </button>
        `;
        
        previewContainer.appendChild(fileItem);
    }
}

// 移除文献文件
function removeLiteratureFile() {
    document.getElementById('literature-file').value = '';
    document.getElementById('literature-file-preview').innerHTML = '';
}

// ==================== 移除照片功能 ====================
function removePhoto(index) {
    const input = document.getElementById('photos');
    const dt = new DataTransfer();
    
    // 重新构建文件列表（排除指定索引的文件）
    Array.from(input.files).forEach((file, i) => {
        if (i !== index) {
            dt.items.add(file);
        }
    });
    
    input.files = dt.files;
    previewPhotos(input); // 重新预览
}

// ==================== 表单提交处理 ====================
document.addEventListener('DOMContentLoaded', function() {
    // 页面加载完成后初始化地图
    setTimeout(initMap, 1000);
    
    // 设置默认日期为今天
    document.getElementById('observation-date').valueAsDate = new Date();
    
    // 表单提交事件
    document.getElementById('record-form').addEventListener('submit', function(e) {
        e.preventDefault(); // 阻止默认提交行为
        
        // 获取表单数据
        const formData = new FormData(this);
        
        // 根据记录类型获取必填字段
        let requiredFields = [];
        if (currentRecordType === 'observation') {
            requiredFields = ['observer-name', 'observation-date', 'location-name', 'species-category'];
        } else if (currentRecordType === 'literature') {
            requiredFields = ['observer-name', 'location-name', 'species-category', 'literature-title', 'literature-file'];
        }
        
        let isValid = true;
        let firstErrorField = null;
        
        // 验证必填字段
        requiredFields.forEach(fieldId => {
            const input = document.getElementById(fieldId);
            if (fieldId === 'literature-file') {
                // 特殊处理文件字段
                if (!input.files || input.files.length === 0) {
                    input.style.borderColor = '#e53e3e';
                    isValid = false;
                    if (!firstErrorField) firstErrorField = input;
                } else {
                    input.style.borderColor = '#e2e8f0';
                }
            } else {
                // 普通文本字段
                if (!input.value.trim()) {
                    if (!firstErrorField) {
                        firstErrorField = input;
                    }
                    input.style.borderColor = '#e53e3e';
                    isValid = false;
                } else {
                    input.style.borderColor = '#e2e8f0';
                }
            }
        });
        
        if (!isValid) {
            alert('请填写所有必填字段（标有红色*的字段）');
            if (firstErrorField) firstErrorField.focus();
            return;
        }
        
        // 构建记录数据对象
        const recordData = {
            recordType: currentRecordType,
            basicInfo: {
                observerName: formData.get('observerName'),
                observerEmail: formData.get('observerEmail'),
                observationDate: formData.get('observationDate'),
                observationTime: formData.get('observationTime')
            },
            location: {
                locationName: formData.get('locationName'),
                latitude: formData.get('latitude'),
                longitude: formData.get('longitude'),
                habitatDescription: formData.get('habitatDescription')
            },
            species: {
                category: formData.get('speciesCategory'),
                name: formData.get('speciesName'),
                count: formData.get('individualCount'),
                lifeStage: formData.get('lifeStage'),
                behavior: formData.get('behavior'),
                description: formData.get('speciesDescription')
            },
            environment: {
                weather: formData.get('weather'),
                temperature: formData.get('temperature'),
                windLevel: formData.get('windLevel')
            },
            additional: {
                notes: formData.get('additionalNotes'),
                dataSharing: formData.get('dataSharing') === 'on'
            },
            timestamp: new Date().toISOString()
        };
        
        // 根据记录类型添加特定数据
        if (currentRecordType === 'observation') {
            const photosInput = document.getElementById('photos');
            recordData.photos = photosInput.files ? Array.from(photosInput.files).map(f => f.name) : [];
            
            // 保存观察记录数据
            saveRecordData(recordData);
            
        } else if (currentRecordType === 'literature') {
            recordData.literature = {
                title: formData.get('literatureTitle'),
                authors: formData.get('literatureAuthors'),
                journal: formData.get('literatureJournal'),
                year: formData.get('literatureYear'),
                url: formData.get('literatureUrl'),
                studyStartDate: formData.get('studyStartDate'),
                studyEndDate: formData.get('studyEndDate'),
                dataExtractionNotes: formData.get('dataExtractionNotes')
            };
            
            const literatureFile = document.getElementById('literature-file');
            recordData.literatureFile = literatureFile.files ? literatureFile.files[0].name : null;
            
            // 处理文献记录并更新榜单
            processLiteratureRecord(recordData);
        }
        
        // 显示成功消息
        const successMessage = document.getElementById('success-message');
        const recordTypeText = currentRecordType === 'observation' ? '观察记录' : '文献记录';
        successMessage.innerHTML = `${recordTypeText}提交成功！感谢您为生物多样性保护做出的贡献。`;
        successMessage.style.display = 'block';
        
        // 滚动到顶部显示成功消息
        window.scrollTo({ top: 0, behavior: 'smooth' });
        
        // 3秒后隐藏成功消息并返回选择界面
        setTimeout(() => {
            successMessage.style.display = 'none';
            backToSelection();
            
            // 通知其他页面数据已更新
            if (window.opener) {
                window.opener.postMessage({ type: 'record-updated', data: recordData }, '*');
            }
            localStorage.setItem('last-updated', new Date().toISOString());
        }, 3000);
    });
});

// ==================== 重置表单功能 ====================
function resetForm() {
    if (confirm('确定要重置表单吗？所有已填写的信息都将丢失。')) {
        // 重置表单
        document.getElementById('record-form').reset();
        
        // 清空照片预览
        document.getElementById('photo-preview').innerHTML = '';
        
        // 重置所有字段的边框颜色
        const inputs = document.querySelectorAll('input, select, textarea');
        inputs.forEach(input => {
            input.style.borderColor = '#e2e8f0';
        });
        
        // 清除地图标记
        if (marker && map) {
            map.removeOverLay(marker);
            marker = null;
        }
        
        // 重新设置默认日期
        document.getElementById('observation-date').valueAsDate = new Date();
    }
}

// ==================== 表单验证辅助功能 ====================
// 实时验证必填字段
document.addEventListener('DOMContentLoaded', function() {
    const requiredFields = [
        'observer-name',
        'observation-date', 
        'location-name',
        'species-category'
    ];
    
    requiredFields.forEach(fieldId => {
        const input = document.getElementById(fieldId);
        if (input) {
            input.addEventListener('blur', function() {
                if (this.value.trim()) {
                    this.style.borderColor = '#38a169'; // 绿色表示已填写
                } else {
                    this.style.borderColor = '#e2e8f0'; // 恢复默认颜色
                }
            });
            
            input.addEventListener('input', function() {
                if (this.style.borderColor === 'rgb(229, 62, 62)') { // 如果是错误状态
                    this.style.borderColor = '#e2e8f0'; // 恢复默认颜色
                }
            });
        }
    });
});

// ==================== 坐标输入辅助功能 ====================
document.addEventListener('DOMContentLoaded', function() {
    const latInput = document.getElementById('latitude');
    const lngInput = document.getElementById('longitude');
    
    // 当手动输入坐标时，在地图上显示标记
    function updateMapMarker() {
        const lat = parseFloat(latInput.value);
        const lng = parseFloat(lngInput.value);
        
        if (!isNaN(lat) && !isNaN(lng) && map) {
            const lnglat = new T.LngLat(lng, lat);
            
            // 清除之前的标记
            if (marker) {
                map.removeOverLay(marker);
            }
            
            // 添加新标记
            marker = new T.Marker(lnglat);
            map.addOverLay(marker);
            
            // 将地图中心移动到标记位置
            map.centerAndZoom(lnglat, 15);
        }
    }
    
    latInput.addEventListener('change', updateMapMarker);
    lngInput.addEventListener('change', updateMapMarker);
});

// ==================== 数据存储功能 ====================
function saveRecordData(recordData) {
    // 从本地存储获取现有记录
    const existingRecords = JSON.parse(localStorage.getItem('biodiversity-records') || '[]');
    
    // 添加新记录
    existingRecords.push(recordData);
    
    // 保存回本地存储
    localStorage.setItem('biodiversity-records', JSON.stringify(existingRecords));
    
    // 更新绿地统计数据
    updateLocationStats(recordData);
}

// 更新绿地统计数据
function updateLocationStats(recordData) {
    const stats = JSON.parse(localStorage.getItem('location-stats') || '{}');
    const locationName = recordData.location.locationName;
    
    if (!stats[locationName]) {
        stats[locationName] = {
            speciesCount: 0,
            recordCount: 0,
            lastUpdated: new Date().toISOString(),
            coordinates: {
                lat: recordData.location.latitude,
                lng: recordData.location.longitude
            }
        };
    }
    
    // 更新统计数据
    stats[locationName].recordCount += 1;
    if (recordData.species.name) {
        stats[locationName].speciesCount += 1;
    }
    stats[locationName].lastUpdated = new Date().toISOString();
    
    // 保存更新后的统计数据
    localStorage.setItem('location-stats', JSON.stringify(stats));
}

// ==================== 获取当前位置功能 ====================
function getCurrentLocation() {
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            function(position) {
                const lat = position.coords.latitude;
                const lng = position.coords.longitude;
                
                document.getElementById('latitude').value = lat.toFixed(6);
                document.getElementById('longitude').value = lng.toFixed(6);
                
                // 在地图上显示位置
                if (map) {
                    const lnglat = new T.LngLat(lng, lat);
                    
                    if (marker) {
                        map.removeOverLay(marker);
                    }
                    
                    marker = new T.Marker(lnglat);
                    map.addOverLay(marker);
                    map.centerAndZoom(lnglat, 16);
                }
            },
            function(error) {
                alert('无法获取您的位置信息：' + error.message);
            }
        );
    } else {
        alert('您的浏览器不支持地理定位功能');
    }
}

// ==================== 文献记录处理功能 ====================
function processLiteratureRecord(recordData) {
    // 从文献记录中提取物种数量信息
    const speciesCount = extractSpeciesCountFromLiterature(recordData);
    
    if (speciesCount > 0) {
        // 构建文献记录数据
        const literatureRecord = {
            locationName: recordData.location.locationName,
            observationDate: recordData.basicInfo.observationDate,
            speciesCategory: recordData.species.category,
            speciesCount: speciesCount,
            area: extractAreaFromLiterature(recordData), // 从文献中提取面积信息
            source: generateSourceCitation(recordData.literature)
        };
        
        // 使用数据管理器处理文献记录
        if (window.dataManager) {
            const result = window.dataManager.processLiteratureRecord(literatureRecord);
            console.log('文献记录处理结果:', result);
        } else {
            console.error('数据管理器未加载');
        }
    } else {
        console.warn('未能从文献记录中提取到有效的物种数量信息');
    }
}

// 从文献记录中提取物种数量
function extractSpeciesCountFromLiterature(recordData) {
    // 从数据提取说明中解析物种数量
    const extractionNotes = recordData.literature.dataExtractionNotes;
    if (extractionNotes) {
        // 尝试从文本中提取数字
        const countMatch = extractionNotes.match(/(\d+)\s*(种|个|只|株)/);
        if (countMatch) {
            return parseInt(countMatch[1]);
        }
    }
    
    // 如果无法从说明中提取，使用个体数量字段
    return parseInt(recordData.species.count) || 0;
}

// 从文献记录中提取面积信息
function extractAreaFromLiterature(recordData) {
    const habitatDescription = recordData.location.habitatDescription;
    if (habitatDescription) {
        // 尝试从栖息地描述中提取面积信息
        const areaMatch = habitatDescription.match(/(\d+)\s*(公顷|平方公里|平方米)/);
        if (areaMatch) {
            let area = parseInt(areaMatch[1]);
            const unit = areaMatch[2];
            
            // 转换为公顷
            if (unit === '平方公里') {
                area *= 100; // 1平方公里 = 100公顷
            } else if (unit === '平方米') {
                area /= 10000; // 1公顷 = 10000平方米
            }
            
            return area;
        }
    }
    
    return 0; // 默认返回0，表示面积未知
}

// 生成文献引用格式
function generateSourceCitation(literature) {
    if (literature.authors && literature.title && literature.journal && literature.year) {
        return `[${literature.authors.split(',')[0]}等, ${literature.year}]`;
    } else if (literature.title) {
        return `[${literature.title}]`;
    } else {
        return '[用户提交]';
    }
}