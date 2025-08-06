// src/pages/LectureDetailPage.tsx

import React, { useState, useEffect, useMemo } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import Layout from '@/components/Layout';
import Breadcrumbs, { BreadcrumbItem } from '@/components/Breadcrumbs';
import axiosInstance from '../lib/axiosInstance';
import DOMPurify from 'dompurify';

import './LectureDetailPage.css';

interface LectureDetail {
  _id: string;
  name: string;
  description?: string;
  imageUrl?: string;
  videoUrl?: string;
  content: string;
  lectureCategory: {
    _id: string;
    name: string;
    description?: string;
  };
  grade: number;
  createdAt: string;
  updatedAt: string;
}

const LectureDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [lecture, setLecture] = useState<LectureDetail | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [iframeHeight, setIframeHeight] = useState<number>(800);

  // === DI CHUYỂN TẤT CẢ CÁC HOOKS LÊN TRÊN CÁC LỆNH RETURN ===

  const breadcrumbItems: BreadcrumbItem[] = useMemo(() => {
    const items: BreadcrumbItem[] = [
      { label: 'Trang chủ', path: '/' },
      { label: 'Bài giảng & Văn mẫu', path: '/mon-ngu-van' },
    ];
    if (lecture) {
      items.push({ label: lecture.name });
    }
    return items;
  }, [lecture]);

  const youtubeEmbedUrl = useMemo(() => {
    if (!lecture?.videoUrl) return '';
    const match = lecture.videoUrl.match(/(?:https?:\/\/)?(?:www\.)?(?:youtube\.com|youtu\.be)\/(?:watch\?v=|embed\/|v\/|)([\w-]{11})/);
    return match ? `https://www.youtube.com/embed/${match[1]}` : '';
  }, [lecture?.videoUrl]);

  // Cần thêm logic để giải mã HTML entities nếu nội dung bị mã hóa
  const rawHtmlContent = useMemo(() => {
    if (!lecture?.content) return '';
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = lecture.content;
    return tempDiv.textContent || tempDiv.innerText || '';
  }, [lecture?.content]);

  const iframeSrcDoc = useMemo(() => {
    // Nếu nội dung chưa được tải, trả về một iframe rỗng
    if (!lecture) {
        return '';
    }

    const resizeScript = `
      function sendHeightToParent() {
          const height = document.body.scrollHeight;
          window.parent.postMessage({ type: 'iframeResize', height: height }, '*');
      }

      document.addEventListener('DOMContentLoaded', function() {
          const pages = document.querySelectorAll('.page-content');
          const navLinks = document.querySelectorAll('.nav-link');
          const prevBtn = document.getElementById('prevBtn');
          const nextBtn = document.getElementById('nextBtn');
          let currentPageIndex = 0;
          if (window.location.hash) {
              const hash = window.location.hash.substring(1);
              const targetPageIndex = Array.from(pages).findIndex(page => page.id === hash);
              if (targetPageIndex >= 0) {
                  currentPageIndex = targetPageIndex;
              }
          }
          function showPage(index) {
              pages.forEach((page, i) => {
                  page.classList.remove('active');
                  if (i === index) {
                      page.classList.add('active');
                  }
              });
              navLinks.forEach((link, i) => {
                  link.classList.remove('active');
                  if (i === index) {
                      link.classList.add('active');
                  }
              });
              updateButtons(index);
              sendHeightToParent();
          }
          function updateButtons(index) {
              if (prevBtn) prevBtn.disabled = index === 0;
              if (nextBtn) nextBtn.disabled = index === pages.length - 1;
          }
          navLinks.forEach((link, index) => {
              link.addEventListener('click', (e) => {
                  e.preventDefault();
                  currentPageIndex = index;
                  showPage(currentPageIndex);
              });
          });
          if (prevBtn) {
            prevBtn.addEventListener('click', () => {
                if (currentPageIndex > 0) {
                    currentPageIndex--;
                    showPage(currentPageIndex);
                }
            });
          }
          if (nextBtn) {
            nextBtn.addEventListener('click', () => {
                if (currentPageIndex < pages.length - 1) {
                    currentPageIndex++;
                    showPage(currentPageIndex);
                }
            });
          }
          showPage(currentPageIndex);
          const observer = new ResizeObserver(() => {
              sendHeightToParent();
          });
          if (document.body) {
              observer.observe(document.body);
          }
          window.addEventListener('beforeunload', () => {
              if (document.body) {
                  observer.unobserve(document.body);
              }
          });
      });
    `;

    return `
      <!DOCTYPE html>
      <html lang="vi">
      <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Nội dung bài giảng</title>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;600;700&display=swap');
            body {
              font-family: 'Poppins', sans-serif;
              line-height: 1.8;
              margin: 0;
              padding: 0;
            }
            .page-content { display: none; }
            .page-content.active { display: block; }
          </style>
      </head>
      <body>
          ${rawHtmlContent}
          <script>${resizeScript}</script>
      </body>
      </html>
    `;
  }, [rawHtmlContent, lecture]); // Đã thêm lecture vào dependency array

  useEffect(() => {
    document.title = lecture?.name ? `${lecture.name} - Bài giảng` : "Chi tiết bài giảng";
    window.scrollTo(0, 0);

    const fetchLecture = async () => {
      if (!slug) {
        setLoading(false);
        setError("Không tìm thấy slug bài giảng.");
        return;
      }
      
      try {
        setLoading(true);
        const response = await axiosInstance.get(`/api/lectures/slug/${slug}`);
        setLecture(response.data);
      } catch (err) {
        if (axios.isAxiosError(err) && err.response?.status === 404) {
          setError("Bài giảng bạn tìm không tồn tại.");
        } else {
          setError('Không thể tải bài giảng. Vui lòng thử lại sau.');
        }
        console.error("Lỗi khi tải chi tiết bài giảng:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchLecture();
  }, [slug, lecture?.name]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data.type === 'iframeResize' && typeof event.data.height === 'number') {
        setIframeHeight(event.data.height);
      }
    };

    window.addEventListener('message', handleMessage);

    return () => {
      window.removeEventListener('message', handleMessage);
    };
  }, []);

  // === CÁC LỆNH RETURN ĐƯỢC ĐẶT SAU KHI GỌI TẤT CẢ CÁC HOOKS ===

  if (loading) {
    return (
      <Layout>
        <div className="detail-status-message text-center py-10">Đang tải bài giảng...</div>
      </Layout>
    );
  }

  if (error) {
    return (
      <Layout>
        <div className="detail-status-message error text-center py-10 text-red-500">{error}</div>
      </Layout>
    );
  }

  if (!lecture) {
    return (
      <Layout>
        <div className="detail-status-message text-center py-10">Không tìm thấy dữ liệu bài giảng.</div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="bg-background text-foreground min-h-screen">
        <section className="bg-secondary/50 py-4 border-b border-border">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <Breadcrumbs items={breadcrumbItems} />
          </div>
        </section>

        <main className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-2">
          <section className="mb-16 bg-card rounded-none shadow-xl  border-border overflow-hidden">
            <div className="p-6 sm:p-8 grid grid-cols-1 sm:grid-cols-11 gap-0">
              <div className="bg-primary/80 rounded-none sm:rounded-tl-lg p-6 flex items-center justify-left shadow-sm col-span-full sm:col-span-9">
                  <h1 className="text-primary-foreground text-2xl sm:text-3xl font-bold text-center">
                      {lecture.name}
                  </h1>
              </div>
              {typeof lecture.grade === 'number' && (
                  <div className="bg-primary/60 sm:rounded-tr-lg sm:rounded-bl-none p-4 flex items-center justify-center shadow-sm col-span-full sm:col-span-2">
                      <span className="text-primary-foreground text-2xl sm:text-3xl font-bold text-center">
                          Lớp: {lecture.grade}
                      </span>
                  </div>
              )}
              {lecture.description && (
                  <div className="bg-[#edece1] p-6 flex items-start justify-start shadow-sm col-span-full sm:col-span-9">
                      <p className="text-black text-base leading-relaxed text-justify">
                          {lecture.description}
                      </p>
                  </div>
              )}
              {lecture.lectureCategory && (
                  <div className="bg-[#f1ebcf] p-4 flex items-start justify-start shadow-sm col-span-full sm:col-span-2">
                      <span className="text-black text-base leading-relaxed justify-left">
                          Chuyên mục: {lecture.lectureCategory.name}
                      </span>
                  </div>
              )}
            </div>
        <div className="p-0 sm:p-0 text-center">
            {lecture.createdAt && (
                <div className="text-sm text-primary-foreground/70">
                    Ngày đăng: {new Date(lecture.createdAt).toLocaleDateString('vi-VN', { day: 'numeric', month: 'long', year: 'numeric' })}
                </div>
            )}
        </div>
            <article className="lecture-article p-0 sm:p-0">
              {youtubeEmbedUrl && (
                <div className="video-container mb-2 aspect-video w-full max-w-4xl mx-auto rounded-lg overflow-hidden shadow-lg">
                  <iframe
                    src={youtubeEmbedUrl}
                    title={lecture.name}
                    frameBorder="0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="w-full h-full"
                  ></iframe>
                </div>
              )}

              <iframe
                id="lecture-iframe"
                srcDoc={iframeSrcDoc}
                style={{ width: '100%', height: `${iframeHeight}px`, border: 'none' }}
                title={lecture.name}
              />

              <footer className="article-footer mt-0 pt-0 pr-10 border-none border-border text-muted-foreground text-sm text-right">
                  <p>Cập nhật lần cuối: {new Date(lecture.updatedAt).toLocaleDateString('vi-VN', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
              </footer>
            </article>
          </section>
        </main>
      </div>
    </Layout>
  );
};

export default LectureDetailPage;