#!/usr/bin/env python3
"""
测试papers接口的改进
验证以下功能：
1. 多次连续请求不会重复触发爬虫（5分钟冷却期）
2. 爬虫的去重逻辑工作正常
3. 错误处理正常工作
"""

import requests
import time
import json

BASE_URL = "http://localhost:8002"

def test_papers_endpoint_multiple_requests():
    """测试多次请求papers接口的行为"""
    print("=" * 50)
    print("测试papers接口的冷却机制")
    print("=" * 50)
    
    # 第一次请求
    print("第一次请求papers接口...")
    try:
        response1 = requests.get(f"{BASE_URL}/papers/")
        print(f"第一次请求状态码: {response1.status_code}")
        print(f"第一次请求响应: {response1.json()}")
    except Exception as e:
        print(f"第一次请求失败: {e}")
        return
    
    # 等待2秒后第二次请求（应该触发冷却机制）
    time.sleep(2)
    print("\n2秒后第二次请求papers接口（应该跳过爬虫）...")
    try:
        response2 = requests.get(f"{BASE_URL}/papers/")
        print(f"第二次请求状态码: {response2.status_code}")
        print(f"第二次请求响应: {response2.json()}")
    except Exception as e:
        print(f"第二次请求失败: {e}")
    
    # 第三次请求（仍在冷却期内）
    time.sleep(2)
    print("\n4秒后第三次请求papers接口（仍应跳过爬虫）...")
    try:
        response3 = requests.get(f"{BASE_URL}/papers/")
        print(f"第三次请求状态码: {response3.status_code}")
        print(f"第三次请求响应: {response3.json()}")
    except Exception as e:
        print(f"第三次请求失败: {e}")

def test_all_papers_endpoint():
    """测试获取所有论文的接口"""
    print("\n" + "=" * 50)
    print("测试获取所有论文接口")
    print("=" * 50)
    
    try:
        response = requests.get(f"{BASE_URL}/papers/all?limit=5")
        print(f"获取所有论文状态码: {response.status_code}")
        papers = response.json()
        print(f"返回论文数量: {len(papers)}")
        
        if papers:
            print(f"第一篇论文标题: {papers[0].get('title', 'N/A')[:50]}...")
            print(f"第一篇论文ID: {papers[0].get('arxiv_id', 'N/A')}")
    except Exception as e:
        print(f"获取所有论文失败: {e}")

def main():
    print("开始测试papers接口的改进...")
    print(f"目标服务器: {BASE_URL}")
    
    # 检查服务器是否运行
    try:
        response = requests.get(f"{BASE_URL}/papers/all?limit=1")
        if response.status_code != 200:
            print("服务器未正常响应，请先启动后端服务")
            return
    except requests.ConnectionError:
        print("无法连接到服务器，请确保后端服务在localhost:8002上运行")
        return
    
    test_all_papers_endpoint()
    test_papers_endpoint_multiple_requests()
    
    print("\n" + "=" * 50)
    print("测试完成！")
    print("如果看到'Scraping skipped'的消息，说明冷却机制工作正常")
    print("日志现在更简洁，使用英文输出")
    print("=" * 50)

if __name__ == "__main__":
    main()