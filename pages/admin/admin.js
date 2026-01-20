// js/admin.js
let currentAdmin = null;

document.addEventListener('DOMContentLoaded', async () => {
    // التحقق من صلاحية الأدمن
    currentAdmin = await getCurrentUser();
    
    if (!currentAdmin || currentAdmin.role !== 'admin') {
        window.location.href = '../index.html';
        return;
    }

    document.getElementById('user-greeting').textContent = `مرحباً ${currentAdmin.name}`;
    
    // تحميل جميع الأقسام
    await loadDashboardStats();
    await loadPendingUsers();
    await loadAllUsers();
    await loadServices();
    await loadSermons();
    await loadExams();
    await loadCertificates();
    await loadAdmins();
    await loadNonAdmins();
    
    // إعداد نماذج الإضافة
    setupAddServiceModal();
    setupAddSermonModal();
    setupAddExamModal();
});

// تحميل إحصائيات لوحة التحكم
async function loadDashboardStats() {
    try {
        // عدد المستخدمين النشطين
        const { data: activeUsers } = await supabase
            .from('users')
            .select('id')
            .eq('status', 'active');

        // عدد المستخدمين قيد المراجعة
        const { data: pendingUsers } = await supabase
            .from('users')
            .select('id')
            .eq('status', 'pending');

        // عدد الخدمات
        const { data: services } = await supabase
            .from('services')
            .select('id')
            .eq('is_active', true);

        // عدد الامتحانات
        const { data: exams } = await supabase
            .from('exams')
            .select('id');

        // أفضل 10 متفوقين
        const { data: topUsers } = await supabase
            .from('exam_answers')
            .select(`
                score,
                users (name)
            `)
            .order('score', { ascending: false })
            .limit(10);

        document.getElementById('active-users').textContent = activeUsers?.length || 0;
        document.getElementById('pending-users').textContent = pendingUsers?.length || 0;
        document.getElementById('total-services').textContent = services?.length || 0;
        document.getElementById('total-exams').textContent = exams?.length || 0;

        // عرض أفضل 10 متفوقين
        const topUsersList = document.getElementById('top-users-list');
        if (topUsers && topUsers.length > 0) {
            let html = '<ol style="padding-right: 20px;">';
            topUsers.forEach((item, index) => {
                html += `
                    <li style="margin-bottom: 10px; padding: 5px 0; border-bottom: 1px solid #f0f0f0;">
                        <div style="display: flex; justify-content: space-between;">
                            <span>${item.users?.name || 'مستخدم'}</span>
                            <span style="font-weight: bold; color: #1a3a52;">${item.score}%</span>
                        </div>
                    </li>
                `;
            });
            html += '</ol>';
            topUsersList.innerHTML = html;
        } else {
            topUsersList.innerHTML = '<p>لا توجد نتائج حالياً</p>';
        }
    } catch (error) {
        console.error('خطأ في تحميل الإحصائيات:', error);
    }
}

// تحميل المستخدمين قيد المراجعة
async function loadPendingUsers() {
    try {
        const users = await getPendingUsers();
        const container = document.getElementById('pending-users-list');
        
        if (users && users.length > 0) {
            let html = '';
            users.forEach(user => {
                const memberType = user.is_church_member ? 'ابن الكنيسة' : 'زائر';
                
                html += `
                    <tr>
                        <td>${user.name}</td>
                        <td>${user.phone || 'لا يوجد'}</td>
                        <td>${memberType}</td>
                        <td>${new Date(user.created_at).toLocaleDateString('ar-EG')}</td>
                        <td class="action-buttons">
                            <button class="action-btn btn-accept" onclick="approveUser('${user.id}')">قبول</button>
                            <button class="action-btn btn-reject" onclick="rejectUser('${user.id}')">رفض</button>
                        </td>
                    </tr>
                `;
            });
            container.innerHTML = html;
        } else {
            container.innerHTML = '<tr><td colspan="5">لا توجد حسابات قيد المراجعة</td></tr>';
        }
    } catch (error) {
        console.error('خطأ في تحميل المستخدمين:', error);
    }
}

// تحميل جميع المستخدمين النشطين
async function loadAllUsers() {
    try {
        const { data: users } = await supabase
            .from('users')
            .select('*')
            .eq('status', 'active')
            .order('created_at', { ascending: false });

        const container = document.getElementById('all-users-list');
        
        if (users && users.length > 0) {
            let html = '';
            users.forEach(user => {
                const memberType = user.is_church_member ? 'ابن الكنيسة' : 'زائر';
                const statusBadge = user.role === 'admin' 
                    ? '<span class="status-badge status-active">أدمن</span>' 
                    : '<span class="status-badge status-active">عضو</span>';
                
                html += `
                    <tr>
                        <td>${user.name}</td>
                        <td>${user.phone || 'لا يوجد'}</td>
                        <td>${memberType}</td>
                        <td>${statusBadge}</td>
                    </tr>
                `;
            });
            container.innerHTML = html;
        } else {
            container.innerHTML = '<tr><td colspan="4">لا توجد حسابات نشطة</td></tr>';
        }
    } catch (error) {
        console.error('خطأ في تحميل المستخدمين:', error);
    }
}

// قبول مستخدم
async function approveUser(userId) {
    if (!confirm('هل تريد قبول هذا المستخدم؟')) return;
    
    try {
        await updateUserStatus(userId, 'active');
        
        // تسجيل إجراء الأدمن
        await supabase
            .from('admin_actions')
            .insert([{
                admin_id: currentAdmin.id,
                action_type: 'user_approval',
                target_id: userId,
                details: { action: 'approved' },
                created_at: new Date().toISOString()
            }]);
        
        alert('تم قبول المستخدم بنجاح');
        await loadPendingUsers();
        await loadAllUsers();
        await loadDashboardStats();
    } catch (error) {
        console.error('خطأ في قبول المستخدم:', error);
        alert('حدث خطأ أثناء قبول المستخدم');
    }
}

// رفض مستخدم
async function rejectUser(userId) {
    if (!confirm('هل تريد رفض هذا المستخدم؟')) return;
    
    try {
        await updateUserStatus(userId, 'rejected');
        
        // تسجيل إجراء الأدمن
        await supabase
            .from('admin_actions')
            .insert([{
                admin_id: currentAdmin.id,
                action_type: 'user_approval',
                target_id: userId,
                details: { action: 'rejected' },
                created_at: new Date().toISOString()
            }]);
        
        alert('تم رفض المستخدم بنجاح');
        await loadPendingUsers();
        await loadAllUsers();
    } catch (error) {
        console.error('خطأ في رفض المستخدم:', error);
        alert('حدث خطأ أثناء رفض المستخدم');
    }
}

// تحميل الخدمات
async function loadServices() {
    try {
        const services = await getServices();
        const container = document.getElementById('services-list');
        
        if (services && services.length > 0) {
            let html = '<div style="display: grid; gap: 15px;">';
            services.forEach(service => {
                html += `
                    <div style="background: #f8f9fa; padding: 15px; border-radius: 8px; border-right: 4px solid #d4af37;">
                        <div style="display: flex; justify-content: space-between; align-items: center;">
                            <div>
                                <h4 style="margin: 0 0 5px 0;">${service.name}</h4>
                                <p style="color: #666; margin: 0; font-size: 14px;">${service.description || 'لا يوجد وصف'}</p>
                            </div>
                            <div class="action-buttons">
                                <button class="action-btn btn-edit" onclick="editService('${service.id}')">تعديل</button>
                                <button class="action-btn btn-delete" onclick="deleteService('${service.id}')">حذف</button>
                            </div>
                        </div>
                    </div>
                `;
            });
            html += '</div>';
            container.innerHTML = html;
        } else {
            container.innerHTML = '<p>لا توجد خدمات حالياً</p>';
        }
    } catch (error) {
        console.error('خطأ في تحميل الخدمات:', error);
    }
}

// إعداد نموذج إضافة خدمة
async function setupAddServiceModal() {
    const form = document.getElementById('add-service-form');
    if (!form) return;
    
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const name = document.getElementById('service-name').value;
        const description = document.getElementById('service-desc').value;
        const password = document.getElementById('service-password').value;
        
        if (!name || !password) {
            alert('يرجى إدخال اسم الخدمة وكلمة السر');
            return;
        }
        
        try {
            const { data, error } = await supabase
                .from('services')
                .insert([{
                    name: name,
                    description: description,
                    is_active: true,
                    order_index: 0,
                    created_at: new Date().toISOString()
                }])
                .select()
                .single();

            if (error) throw error;

            // إضافة كلمة السر للخدمة
            await supabase
                .from('service_passwords')
                .insert([{
                    service_id: data.id,
                    password: password,
                    created_at: new Date().toISOString()
                }]);

            // تسجيل إجراء الأدمن
            await supabase
                .from('admin_actions')
                .insert([{
                    admin_id: currentAdmin.id,
                    action_type: 'service_add',
                    target_id: data.id,
                    details: { name: name },
                    created_at: new Date().toISOString()
                }]);
            
            alert('تم إضافة الخدمة بنجاح');
            form.reset();
            closeModal('add-service-modal');
            await loadServices();
            await loadDashboardStats();
        } catch (error) {
            console.error('خطأ في إضافة الخدمة:', error);
            alert('حدث خطأ أثناء إضافة الخدمة');
        }
    });
}

// فتح نافذة إضافة خدمة
function openAddServiceModal() {
    document.getElementById('add-service-modal').classList.add('show');
}

// تحميل الوعظات
async function loadSermons() {
    try {
        const { data: sermons } = await supabase
            .from('sermons')
            .select(`
                *,
                services (name)
            `)
            .order('date', { ascending: false });

        const container = document.getElementById('sermons-list');
        
        if (sermons && sermons.length > 0) {
            let html = '<div style="display: grid; gap: 15px;">';
            sermons.forEach(sermon => {
                html += `
                    <div style="background: #f8f9fa; padding: 15px; border-radius: 8px;">
                        <h4 style="margin: 0 0 5px 0;">${sermon.title}</h4>
                        <p style="color: #666; margin: 0 0 5px 0; font-size: 14px;">
                            الخدمة: ${sermon.services?.name || 'غير محدد'} | 
                            التاريخ: ${new Date(sermon.date).toLocaleDateString('ar-EG')}
                        </p>
                        <p style="color: #333; margin: 10px 0; font-size: 14px;">
                            ${sermon.content.substring(0, 200)}...
                        </p>
                        <div class="action-buttons">
                            <button class="action-btn btn-edit" onclick="editSermon('${sermon.id}')">تعديل</button>
                            <button class="action-btn btn-delete" onclick="deleteSermon('${sermon.id}')">حذف</button>
                        </div>
                    </div>
                `;
            });
            html += '</div>';
            container.innerHTML = html;
        } else {
            container.innerHTML = '<p>لا توجد وعظات حالياً</p>';
        }
    } catch (error) {
        console.error('خطأ في تحميل الوعظات:', error);
    }
}

// إعداد نموذج إضافة وعظة
async function setupAddSermonModal() {
    const form = document.getElementById('add-sermon-form');
    if (!form) return;
    
    // تحميل قائمة الخدمات
    await loadServiceSelect('sermon-service');
    
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const date = document.getElementById('sermon-date').value;
        const title = document.getElementById('sermon-title').value;
        const serviceId = document.getElementById('sermon-service').value;
        const content = document.getElementById('sermon-content').value;
        
        if (!date || !title || !serviceId || !content) {
            alert('يرجى ملء جميع الحقول المطلوبة');
            return;
        }
        
        try {
            const { error } = await supabase
                .from('sermons')
                .insert([{
                    title: title,
                    content: content,
                    service_id: serviceId,
                    date: date,
                    created_at: new Date().toISOString()
                }]);

            if (error) throw error;

            // تسجيل إجراء الأدمن
            await supabase
                .from('admin_actions')
                .insert([{
                    admin_id: currentAdmin.id,
                    action_type: 'sermon_add',
                    details: { title: title },
                    created_at: new Date().toISOString()
                }]);
            
            alert('تم إضافة الوعظة بنجاح');
            form.reset();
            closeModal('add-sermon-modal');
            await loadSermons();
        } catch (error) {
            console.error('خطأ في إضافة الوعظة:', error);
            alert('حدث خطأ أثناء إضافة الوعظة');
        }
    });
}

// تحميل قائمة الخدمات في عنصر select
async function loadServiceSelect(selectId) {
    try {
        const services = await getServices();
        const select = document.getElementById(selectId);
        
        if (services && services.length > 0) {
            let html = '<option value="">اختر خدمة...</option>';
            services.forEach(service => {
                html += `<option value="${service.id}">${service.name}</option>`;
            });
            select.innerHTML = html;
        }
    } catch (error) {
        console.error('خطأ في تحميل الخدمات:', error);
    }
}

// فتح نافذة إضافة وعظة
function openAddSermonModal() {
    document.getElementById('add-sermon-modal').classList.add('show');
}

// تحميل الامتحانات
async function loadExams() {
    try {
        const { data: exams } = await supabase
            .from('exams')
            .select(`
                *,
                services (name)
            `)
            .order('created_at', { ascending: false });

        const container = document.getElementById('exams-list');
        
        if (exams && exams.length > 0) {
            let html = '<div style="display: grid; gap: 15px;">';
            exams.forEach(exam => {
                const questionsCount = Array.isArray(exam.questions) ? exam.questions.length : 0;
                
                html += `
                    <div style="background: #f8f9fa; padding: 15px; border-radius: 8px;">
                        <h4 style="margin: 0 0 5px 0;">${exam.title}</h4>
                        <p style="color: #666; margin: 0 0 5px 0; font-size: 14px;">
                            الخدمة: ${exam.services?.name || 'غير محدد'} | 
                            عدد الأسئلة: ${questionsCount}
                        </p>
                        <p style="color: #333; margin: 10px 0; font-size: 14px;">
                            ${exam.description || 'لا يوجد وصف'}
                        </p>
                        <div class="action-buttons">
                            <button class="action-btn btn-edit" onclick="editExam('${exam.id}')">تعديل</button>
                            <button class="action-btn btn-delete" onclick="deleteExam('${exam.id}')">حذف</button>
                            <button class="action-btn btn-success" onclick="viewExamResults('${exam.id}')">نتائج</button>
                        </div>
                    </div>
                `;
            });
            html += '</div>';
            container.innerHTML = html;
        } else {
            container.innerHTML = '<p>لا توجد امتحانات حالياً</p>';
        }
    } catch (error) {
        console.error('خطأ في تحميل الامتحانات:', error);
    }
}

// إعداد نموذج إضافة امتحان
async function setupAddExamModal() {
    const form = document.getElementById('add-exam-form');
    if (!form) return;
    
    // تحميل قائمة الخدمات
    await loadServiceSelect('exam-service');
    
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const title = document.getElementById('exam-title').value;
        const description = document.getElementById('exam-description').value;
        const serviceId = document.getElementById('exam-service').value;
        const questionsJson = document.getElementById('exam-questions').value;
        
        if (!title || !serviceId || !questionsJson) {
            alert('يرجى ملء جميع الحقول المطلوبة');
            return;
        }
        
        try {
            const questions = JSON.parse(questionsJson);
            
            if (!Array.isArray(questions) || questions.length === 0) {
                alert('يرجى إدخال أسئلة صحيحة بتنسيق JSON');
                return;
            }
            
            const { error } = await supabase
                .from('exams')
                .insert([{
                    title: title,
                    description: description,
                    service_id: serviceId,
                    questions: questions,
                    is_active: true,
                    created_at: new Date().toISOString()
                }]);

            if (error) throw error;

            // تسجيل إجراء الأدمن
            await supabase
                .from('admin_actions')
                .insert([{
                    admin_id: currentAdmin.id,
                    action_type: 'exam_add',
                    details: { title: title, question_count: questions.length },
                    created_at: new Date().toISOString()
                }]);
            
            alert('تم إضافة الامتحان بنجاح');
            form.reset();
            closeModal('add-exam-modal');
            await loadExams();
        } catch (error) {
            console.error('خطأ في إضافة الامتحان:', error);
            alert('حدث خطأ أثناء إضافة الامتحان. تأكد من تنسيق JSON');
        }
    });
}

// فتح نافذة إضافة امتحان
function openAddExamModal() {
    document.getElementById('add-exam-modal').classList.add('show');
}

// تحميل الشهادات
async function loadCertificates() {
    try {
        const { data: certificates } = await supabase
            .from('certificates')
            .select(`
                *,
                exams (title),
                users (name)
            `)
            .order('issued_at', { ascending: false });

        const container = document.getElementById('certificates-list');
        
        if (certificates && certificates.length > 0) {
            let html = '<div style="display: grid; gap: 15px;">';
            certificates.forEach(cert => {
                html += `
                    <div style="background: #f8f9fa; padding: 15px; border-radius: 8px;">
                        <h4 style="margin: 0 0 5px 0;">${cert.exams?.title || 'غير محدد'}</h4>
                        <p style="color: #666; margin: 0 0 5px 0; font-size: 14px;">
                            المستخدم: ${cert.users?.name || 'غير محدد'} | 
                            الدرجة: ${cert.score}%
                        </p>
                        <p style="color: #333; margin: 10px 0; font-size: 14px;">
                            رقم الشهادة: ${cert.certificate_number}
                        </p>
                        <div class="action-buttons">
                            <button class="action-btn btn-edit" onclick="viewCertificate('${cert.id}')">عرض</button>
                            <button class="action-btn btn-delete" onclick="deleteCertificate('${cert.id}')">حذف</button>
                        </div>
                    </div>
                `;
            });
            html += '</div>';
            container.innerHTML = html;
        } else {
            container.innerHTML = '<p>لا توجد شهادات حالياً</p>';
        }
    } catch (error) {
        console.error('خطأ في تحميل الشهادات:', error);
    }
}

// تحميل قائمة الأدمن
async function loadAdmins() {
    try {
        const { data: admins } = await supabase
            .from('users')
            .select('*')
            .eq('role', 'admin')
            .eq('status', 'active');

        const container = document.getElementById('admins-list');
        
        if (admins && admins.length > 0) {
            let html = '';
            admins.forEach(admin => {
                const isCurrentUser = admin.id === currentAdmin.id;
                const disabledAttr = isCurrentUser ? 'disabled' : '';
                
                html += `
                    <tr>
                        <td>${admin.name}</td>
                        <td>${admin.phone || 'لا يوجد'}</td>
                        <td>
                            <button class="action-btn btn-danger" onclick="removeAdmin('${admin.id}')" ${disabledAttr}>
                                إزالة صلاحيات
                            </button>
                        </td>
                    </tr>
                `;
            });
            container.innerHTML = html;
        } else {
            container.innerHTML = '<tr><td colspan="3">لا توجد أدمن حالياً</td></tr>';
        }
    } catch (error) {
        console.error('خطأ في تحميل الأدمن:', error);
    }
}

// تحميل المستخدمين غير الأدمن
async function loadNonAdmins() {
    try {
        const { data: nonAdmins } = await supabase
            .from('users')
            .select('*')
            .eq('role', 'user')
            .eq('status', 'active');

        const container = document.getElementById('non-admins-list');
        
        if (nonAdmins && nonAdmins.length > 0) {
            let html = '';
            nonAdmins.forEach(user => {
                html += `
                    <tr>
                        <td>${user.name}</td>
                        <td>${user.phone || 'لا يوجد'}</td>
                        <td>
                            <button class="action-btn btn-success" onclick="makeAdmin('${user.id}')">
                                تعيين كأدمن
                            </button>
                        </td>
                    </tr>
                `;
            });
            container.innerHTML = html;
        } else {
            container.innerHTML = '<tr><td colspan="3">لا توجد مستخدمين متاحين</td></tr>';
        }
    } catch (error) {
        console.error('خطأ في تحميل المستخدمين:', error);
    }
}

// تعيين مستخدم كأدمن
async function makeAdmin(userId) {
    if (!confirm('هل تريد تعيين هذا المستخدم كأدمن؟')) return;
    
    try {
        const { error } = await supabase
            .from('users')
            .update({ role: 'admin' })
            .eq('id', userId);

        if (error) throw error;

        // تسجيل إجراء الأدمن
        await supabase
            .from('admin_actions')
            .insert([{
                admin_id: currentAdmin.id,
                action_type: 'make_admin',
                target_id: userId,
                details: {},
                created_at: new Date().toISOString()
            }]);
        
        alert('تم تعيين المستخدم كأدمن بنجاح');
        await loadAdmins();
        await loadNonAdmins();
    } catch (error) {
        console.error('خطأ في تعيين الأدمن:', error);
        alert('حدث خطأ أثناء تعيين الأدمن');
    }
}

// إزالة صلاحيات الأدمن
async function removeAdmin(userId) {
    if (!confirm('هل تريد إزالة صلاحيات الأدمن من هذا المستخدم؟')) return;
    
    try {
        const { error } = await supabase
            .from('users')
            .update({ role: 'user' })
            .eq('id', userId);

        if (error) throw error;

        // تسجيل إجراء الأدمن
        await supabase
            .from('admin_actions')
            .insert([{
                admin_id: currentAdmin.id,
                action_type: 'remove_admin',
                target_id: userId,
                details: {},
                created_at: new Date().toISOString()
            }]);
        
        alert('تم إزالة صلاحيات الأدمن بنجاح');
        await loadAdmins();
        await loadNonAdmins();
    } catch (error) {
        console.error('خطأ في إزالة صلاحيات الأدمن:', error);
        alert('حدث خطأ أثناء إزالة صلاحيات الأدمن');
    }
}

// وظائف النوافذ المنبثقة
function openModal(modalId) {
    document.getElementById(modalId).classList.add('show');
}

function closeModal(modalId) {
    document.getElementById(modalId).classList.remove('show');
}

function switchSection(sectionId) {
    // تحديد الروابط النشطة
    document.querySelectorAll('.sidebar-nav a').forEach(link => {
        link.classList.remove('active');
    });
    
    // تفعيل الرابط المختار
    const link = document.querySelector(`[onclick="switchSection('${sectionId}')"]`);
    if (link) link.classList.add('active');
    
    // إظهار القسم المختار
    document.querySelectorAll('.content-section').forEach(section => {
        section.classList.remove('active');
    });
    document.getElementById(sectionId).classList.add('active');
}

async function logoutAdmin() {
    if (confirm('هل تريد تسجيل الخروج؟')) {
        await logoutUser();
        window.location.href = '../index.html';
    }
}

// إغلاق النوافذ المنبثقة عند النقر خارجها
window.onclick = function(event) {
    const modals = document.querySelectorAll('.modal');
    modals.forEach(modal => {
        if (event.target === modal) {
            modal.classList.remove('show');
        }
    });
}

// وظائف مساعدة للتعديل والحذف (تطوير لاحق)
function editService(serviceId) {
    alert('تعديل الخدمة - هذه الميزة تحت التطوير');
}

function deleteService(serviceId) {
    if (!confirm('هل تريد حذف هذه الخدمة؟')) return;
    alert('حذف الخدمة - هذه الميزة تحت التطوير');
}

function editSermon(sermonId) {
    alert('تعديل الوعظة - هذه الميزة تحت التطوير');
}

function deleteSermon(sermonId) {
    if (!confirm('هل تريد حذف هذه الوعظة؟')) return;
    alert('حذف الوعظة - هذه الميزة تحت التطوير');
}

function editExam(examId) {
    alert('تعديل الامتحان - هذه الميزة تحت التطوير');
}

function deleteExam(examId) {
    if (!confirm('هل تريد حذف هذا الامتحان؟')) return;
    alert('حذف الامتحان - هذه الميزة تحت التطوير');
}

function viewExamResults(examId) {
    alert('عرض نتائج الامتحان - هذه الميزة تحت التطوير');
}

function viewCertificate(certId) {
    alert('عرض الشهادة - هذه الميزة تحت التطوير');
}

function deleteCertificate(certId) {
    if (!confirm('هل تريد حذف هذه الشهادة؟')) return;
    alert('حذف الشهادة - هذه الميزة تحت التطوير');
}
// ========== وظائف التعديل والحذف الكاملة ==========

// تعديل خدمة
async function editService(serviceId) {
    try {
        const { data: service, error } = await supabase
            .from('services')
            .select('*')
            .eq('id', serviceId)
            .single();
        
        if (error) throw error;
        
        // إنشاء نافذة التعديل
        const modalHtml = `
            <div id="edit-service-modal" class="modal show">
                <div class="modal-content">
                    <div class="modal-header">
                        <h3>✏️ تعديل الخدمة</h3>
                        <button class="modal-close" onclick="closeModal('edit-service-modal')">×</button>
                    </div>
                    <div class="modal-body">
                        <form id="edit-service-form">
                            <input type="hidden" id="edit-service-id" value="${service.id}">
                            <div class="form-group">
                                <label for="edit-service-name">اسم الخدمة *</label>
                                <input type="text" id="edit-service-name" class="form-control" value="${service.name}" required>
                            </div>
                            <div class="form-group">
                                <label for="edit-service-desc">وصف الخدمة</label>
                                <textarea id="edit-service-desc" class="form-control" rows="3">${service.description || ''}</textarea>
                            </div>
                            <div class="form-group">
                                <label for="edit-service-status">حالة الخدمة</label>
                                <select id="edit-service-status" class="form-control">
                                    <option value="true" ${service.is_active ? 'selected' : ''}>نشطة</option>
                                    <option value="false" ${!service.is_active ? 'selected' : ''}>غير نشطة</option>
                                </select>
                            </div>
                            <div style="display: flex; gap: 10px; margin-top: 30px;">
                                <button type="submit" class="btn btn-success" style="flex: 1;">💾 حفظ التعديلات</button>
                                <button type="button" class="btn btn-secondary" onclick="closeModal('edit-service-modal')" style="flex: 1;">إلغاء</button>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        `;
        
        // إضافة النافذة للصفحة
        document.body.insertAdjacentHTML('beforeend', modalHtml);
        
        // إضافة حدث النموذج
        document.getElementById('edit-service-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const name = document.getElementById('edit-service-name').value;
            const description = document.getElementById('edit-service-desc').value;
            const isActive = document.getElementById('edit-service-status').value === 'true';
            
            try {
                const { error: updateError } = await supabase
                    .from('services')
                    .update({
                        name: name,
                        description: description,
                        is_active: isActive,
                        updated_at: new Date().toISOString()
                    })
                    .eq('id', service.id);
                
                if (updateError) throw updateError;
                
                // تسجيل إجراء الأدمن
                await supabase
                    .from('admin_actions')
                    .insert([{
                        admin_id: currentAdmin.id,
                        action_type: 'service_update',
                        target_id: service.id,
                        details: { 
                            action: 'updated',
                            old_name: service.name,
                            new_name: name 
                        },
                        created_at: new Date().toISOString()
                    }]);
                
                alert('تم تحديث الخدمة بنجاح');
                closeModal('edit-service-modal');
                await loadServices();
                await loadDashboardStats();
                
            } catch (error) {
                console.error('❌ خطأ في تحديث الخدمة:', error);
                alert('حدث خطأ في تحديث الخدمة');
            }
        });
        
    } catch (error) {
        console.error('❌ خطأ في تحميل بيانات الخدمة:', error);
        alert('حدث خطأ في تحميل بيانات الخدمة');
    }
}

// حذف خدمة
async function deleteService(serviceId) {
    if (!confirm('هل تريد حذف هذه الخدمة؟ سيتم حذف جميع الوعظات والامتحانات المرتبطة بها.')) {
        return;
    }
    
    try {
        // حذف كلمات السر المرتبطة
        await supabase
            .from('service_passwords')
            .delete()
            .eq('service_id', serviceId);
        
        // حذف الخدمة
        const { error } = await supabase
            .from('services')
            .delete()
            .eq('id', serviceId);
        
        if (error) throw error;
        
        // تسجيل إجراء الأدمن
        await supabase
            .from('admin_actions')
            .insert([{
                admin_id: currentAdmin.id,
                action_type: 'service_delete',
                target_id: serviceId,
                details: { action: 'deleted' },
                created_at: new Date().toISOString()
            }]);
        
        alert('تم حذف الخدمة بنجاح');
        await loadServices();
        await loadDashboardStats();
        
    } catch (error) {
        console.error('❌ خطأ في حذف الخدمة:', error);
        alert('حدث خطأ في حذف الخدمة');
    }
}

// تعديل وعظة
async function editSermon(sermonId) {
    try {
        const { data: sermon, error } = await supabase
            .from('sermons')
            .select(`
                *,
                services!inner(name)
            `)
            .eq('id', sermonId)
            .single();
        
        if (error) throw error;
        
        // جلب جميع الخدمات
        const services = await getServices();
        
        // إنشاء نافذة التعديل
        const modalHtml = `
            <div id="edit-sermon-modal" class="modal show">
                <div class="modal-content">
                    <div class="modal-header">
                        <h3>✏️ تعديل الوعظة</h3>
                        <button class="modal-close" onclick="closeModal('edit-sermon-modal')">×</button>
                    </div>
                    <div class="modal-body">
                        <form id="edit-sermon-form">
                            <input type="hidden" id="edit-sermon-id" value="${sermon.id}">
                            <div class="form-group">
                                <label for="edit-sermon-date">التاريخ *</label>
                                <input type="date" id="edit-sermon-date" class="form-control" 
                                       value="${sermon.date.split('T')[0]}" required>
                            </div>
                            <div class="form-group">
                                <label for="edit-sermon-title">العنوان *</label>
                                <input type="text" id="edit-sermon-title" class="form-control" 
                                       value="${sermon.title}" required>
                            </div>
                            <div class="form-group">
                                <label for="edit-sermon-service">الخدمة *</label>
                                <select id="edit-sermon-service" class="form-control" required>
                                    <option value="">اختر خدمة...</option>
                                    ${services.map(s => 
                                        `<option value="${s.id}" ${s.id === sermon.service_id ? 'selected' : ''}>
                                            ${s.name}
                                        </option>`
                                    ).join('')}
                                </select>
                            </div>
                            <div class="form-group">
                                <label for="edit-sermon-content">المحتوى *</label>
                                <textarea id="edit-sermon-content" class="form-control" rows="10" required>${sermon.content}</textarea>
                            </div>
                            <div style="display: flex; gap: 10px; margin-top: 30px;">
                                <button type="submit" class="btn btn-success" style="flex: 1;">💾 حفظ التعديلات</button>
                                <button type="button" class="btn btn-secondary" onclick="closeModal('edit-sermon-modal')" style="flex: 1;">إلغاء</button>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        `;
        
        // إضافة النافذة للصفحة
        document.body.insertAdjacentHTML('beforeend', modalHtml);
        
        // إضافة حدث النموذج
        document.getElementById('edit-sermon-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const date = document.getElementById('edit-sermon-date').value;
            const title = document.getElementById('edit-sermon-title').value;
            const serviceId = document.getElementById('edit-sermon-service').value;
            const content = document.getElementById('edit-sermon-content').value;
            
            try {
                const { error: updateError } = await supabase
                    .from('sermons')
                    .update({
                        date: date,
                        title: title,
                        service_id: serviceId,
                        content: content,
                        updated_at: new Date().toISOString()
                    })
                    .eq('id', sermon.id);
                
                if (updateError) throw updateError;
                
                // تسجيل إجراء الأدمن
                await supabase
                    .from('admin_actions')
                    .insert([{
                        admin_id: currentAdmin.id,
                        action_type: 'sermon_update',
                        target_id: sermon.id,
                        details: { 
                            action: 'updated',
                            old_title: sermon.title,
                            new_title: title 
                        },
                        created_at: new Date().toISOString()
                    }]);
                
                alert('تم تحديث الوعظة بنجاح');
                closeModal('edit-sermon-modal');
                await loadSermons();
                
            } catch (error) {
                console.error('❌ خطأ في تحديث الوعظة:', error);
                alert('حدث خطأ في تحديث الوعظة');
            }
        });
        
    } catch (error) {
        console.error('❌ خطأ في تحميل بيانات الوعظة:', error);
        alert('حدث خطأ في تحميل بيانات الوعظة');
    }
}

// حذف وعظة
async function deleteSermon(sermonId) {
    if (!confirm('هل تريد حذف هذه الوعظة؟')) {
        return;
    }
    
    try {
        const { error } = await supabase
            .from('sermons')
            .delete()
            .eq('id', sermonId);
        
        if (error) throw error;
        
        // تسجيل إجراء الأدمن
        await supabase
            .from('admin_actions')
            .insert([{
                admin_id: currentAdmin.id,
                action_type: 'sermon_delete',
                target_id: sermonId,
                details: { action: 'deleted' },
                created_at: new Date().toISOString()
            }]);
        
        alert('تم حذف الوعظة بنجاح');
        await loadSermons();
        
    } catch (error) {
        console.error('❌ خطأ في حذف الوعظة:', error);
        alert('حدث خطأ في حذف الوعظة');
    }
}
// تعديل امتحان
async function editExam(examId) {
    try {
        const { data: exam, error } = await supabase
            .from('exams')
            .select(`
                *,
                services!inner(name)
            `)
            .eq('id', examId)
            .single();
        
        if (error) throw error;
        
        // جلب جميع الخدمات
        const services = await getServices();
        
        // إنشاء نافذة التعديل
        const modalHtml = `
            <div id="edit-exam-modal" class="modal show">
                <div class="modal-content" style="max-width: 900px;">
                    <div class="modal-header">
                        <h3>✏️ تعديل الامتحان</h3>
                        <button class="modal-close" onclick="closeModal('edit-exam-modal')">×</button>
                    </div>
                    <div class="modal-body">
                        <form id="edit-exam-form">
                            <input type="hidden" id="edit-exam-id" value="${exam.id}">
                            <div class="form-group">
                                <label for="edit-exam-title">عنوان الامتحان *</label>
                                <input type="text" id="edit-exam-title" class="form-control" 
                                       value="${exam.title}" required>
                            </div>
                            <div class="form-group">
                                <label for="edit-exam-description">وصف الامتحان</label>
                                <textarea id="edit-exam-description" class="form-control" rows="3">${exam.description || ''}</textarea>
                            </div>
                            <div class="form-group">
                                <label for="edit-exam-service">الخدمة *</label>
                                <select id="edit-exam-service" class="form-control" required>
                                    <option value="">اختر خدمة...</option>
                                    ${services.map(s => 
                                        `<option value="${s.id}" ${s.id === exam.service_id ? 'selected' : ''}>
                                            ${s.name}
                                        </option>`
                                    ).join('')}
                                </select>
                            </div>
                            <div class="form-group">
                                <label for="edit-exam-questions">الأسئلة (JSON) *</label>
                                <textarea id="edit-exam-questions" class="form-control" rows="10" required>${JSON.stringify(exam.questions, null, 2)}</textarea>
                                <small style="color: #666;">يجب أن تكون بتنسيق JSON صحيح</small>
                            </div>
                            <div style="display: flex; gap: 10px; margin-top: 30px;">
                                <button type="submit" class="btn btn-success" style="flex: 1;">💾 حفظ التعديلات</button>
                                <button type="button" class="btn btn-secondary" onclick="closeModal('edit-exam-modal')" style="flex: 1;">إلغاء</button>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        `;
        
        // إضافة النافذة للصفحة
        document.body.insertAdjacentHTML('beforeend', modalHtml);
        
        // إضافة حدث النموذج
        document.getElementById('edit-exam-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const title = document.getElementById('edit-exam-title').value;
            const description = document.getElementById('edit-exam-description').value;
            const serviceId = document.getElementById('edit-exam-service').value;
            const questionsJson = document.getElementById('edit-exam-questions').value;
            
            try {
                const questions = JSON.parse(questionsJson);
                
                const { error: updateError } = await supabase
                    .from('exams')
                    .update({
                        title: title,
                        description: description,
                        service_id: serviceId,
                        questions: questions,
                        updated_at: new Date().toISOString()
                    })
                    .eq('id', exam.id);
                
                if (updateError) throw updateError;
                
                // تسجيل إجراء الأدمن
                await supabase
                    .from('admin_actions')
                    .insert([{
                        admin_id: currentAdmin.id,
                        action_type: 'exam_update',
                        target_id: exam.id,
                        details: { 
                            action: 'updated',
                            old_title: exam.title,
                            new_title: title 
                        },
                        created_at: new Date().toISOString()
                    }]);
                
                alert('تم تحديث الامتحان بنجاح');
                closeModal('edit-exam-modal');
                await loadExams();
                
            } catch (error) {
                console.error('❌ خطأ في تحديث الامتحان:', error);
                alert('حدث خطأ في تحديث الامتحان. تأكد من تنسيق JSON');
            }
        });
        
    } catch (error) {
        console.error('❌ خطأ في تحميل بيانات الامتحان:', error);
        alert('حدث خطأ في تحميل بيانات الامتحان');
    }
}

// حذف امتحان
async function deleteExam(examId) {
    if (!confirm('هل تريد حذف هذا الامتحان؟ سيتم حذف جميع النتائج المرتبطة به.')) {
        return;
    }
    
    try {
        // حذف النتائج المرتبطة
        await supabase
            .from('exam_answers')
            .delete()
            .eq('exam_id', examId);
        
        // حذف الامتحان
        const { error } = await supabase
            .from('exams')
            .delete()
            .eq('id', examId);
        
        if (error) throw error;
        
        // تسجيل إجراء الأدمن
        await supabase
            .from('admin_actions')
            .insert([{
                admin_id: currentAdmin.id,
                action_type: 'exam_delete',
                target_id: examId,
                details: { action: 'deleted' },
                created_at: new Date().toISOString()
            }]);
        
        alert('تم حذف الامتحان بنجاح');
        await loadExams();
        await loadDashboardStats();
        
    } catch (error) {
        console.error('❌ خطأ في حذف الامتحان:', error);
        alert('حدث خطأ في حذف الامتحان');
    }
}

// عرض نتائج امتحان
async function viewExamResults(examId) {
    try {
        const { data: results, error } = await supabase
            .from('exam_answers')
            .select(`
                *,
                users!inner(name, email)
            `)
            .eq('exam_id', examId)
            .order('score', { ascending: false });
        
        if (error) throw error;
        
        // إنشاء نافذة النتائج
        let resultsHtml = '<table style="width: 100%; border-collapse: collapse;">';
        resultsHtml += `
            <thead>
                <tr style="background: #f8f9fa;">
                    <th style="padding: 12px; text-align: right;">المستخدم</th>
                    <th style="padding: 12px; text-align: center;">الدرجة</th>
                    <th style="padding: 12px; text-align: left;">تاريخ التسليم</th>
                </tr>
            </thead>
            <tbody>
        `;
        
        if (results && results.length > 0) {
            results.forEach((result, index) => {
                const medal = index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : '📊';
                const date = new Date(result.submitted_at).toLocaleDateString('ar-EG');
                
                resultsHtml += `
                    <tr style="border-bottom: 1px solid #eee;">
                        <td style="padding: 12px;">
                            <div style="display: flex; align-items: center; gap: 10px;">
                                <span style="font-size: 20px;">${medal}</span>
                                <div>
                                    <div>${result.users?.name || 'مستخدم'}</div>
                                    <div style="font-size: 12px; color: #666;">${result.users?.email || ''}</div>
                                </div>
                            </div>
                        </td>
                        <td style="padding: 12px; text-align: center; font-weight: bold; color: ${result.score >= 60 ? '#28a745' : '#dc3545'}">
                            ${result.score}%
                        </td>
                        <td style="padding: 12px;">${date}</td>
                    </tr>
                `;
            });
        } else {
            resultsHtml += `
                <tr>
                    <td colspan="3" style="text-align: center; padding: 40px; color: #666;">
                        لا توجد نتائج لهذا الامتحان بعد
                    </td>
                </tr>
            `;
        }
        
        resultsHtml += '</tbody></table>';
        
        const modalHtml = `
            <div id="exam-results-modal" class="modal show">
                <div class="modal-content" style="max-width: 800px;">
                    <div class="modal-header">
                        <h3>📊 نتائج الامتحان</h3>
                        <button class="modal-close" onclick="closeModal('exam-results-modal')">×</button>
                    </div>
                    <div class="modal-body">
                        ${resultsHtml}
                        <div style="margin-top: 30px; text-align: center;">
                            <button class="btn btn-primary" onclick="exportExamResults('${examId}')">
                                📥 تصدير النتائج
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        // إضافة النافذة للصفحة
        document.body.insertAdjacentHTML('beforeend', modalHtml);
        
    } catch (error) {
        console.error('❌ خطأ في عرض النتائج:', error);
        alert('حدث خطأ في عرض النتائج');
    }
}

// تصدير نتائج امتحان
async function exportExamResults(examId) {
    try {
        const { data: results, error } = await supabase
            .from('exam_answers')
            .select(`
                *,
                users!inner(name, email),
                exams!inner(title)
            `)
            .eq('exam_id', examId)
            .order('score', { ascending: false });
        
        if (error) throw error;
        
        if (!results || results.length === 0) {
            alert('لا توجد نتائج للتصدير');
            return;
        }
        
        let csv = 'الترتيب,اسم الطالب,البريد الإلكتروني,الدرجة,تاريخ التسليم\n';
        
        results.forEach((result, index) => {
            const date = new Date(result.submitted_at).toLocaleDateString('ar-EG');
            csv += `${index + 1},${result.users?.name || 'مستخدم'},${result.users?.email || ''},${result.score}%,${date}\n`;
        });
        
        const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        
        link.setAttribute('href', url);
        link.setAttribute('download', `نتائج_${results[0].exams?.title || 'الامتحان'}_${new Date().toISOString().split('T')[0]}.csv`);
        link.style.visibility = 'hidden';
        
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        alert('تم تصدير النتائج بنجاح');
        
    } catch (error) {
        console.error('❌ خطأ في تصدير النتائج:', error);
        alert('حدث خطأ في تصدير النتائج');
    }
}
