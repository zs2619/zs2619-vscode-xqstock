'use strict';

import * as vscode from 'vscode';
import axios from 'axios';


// interface Record{
//     price:number;
//     amount:number;
// }
// interface StockRealTimeInfo {
//     symbol:string;
//     timeStamp:number;
//     current:number;
//     // sellRecord:Record[];
//     // buyRecord:Record[];
// }


/**
 * 股票行情信息接口
 */
interface QuoteInfo{
    symbol:string; // 代码
    current:number; // 当前价
    percent:number; // 涨跌幅
    avg_price:number; // 均价
    high:number; // 最高
    low:number; // 最低
}

/**
 * 解析实时行情数据
 * @param response API响应数据
 */
function parseRealTimeInfo(response:any) {
    let quote:QuoteInfo={
        symbol:response["symbol"],
        current:response["current"],
        percent:response["percent"],
        avg_price:response["avg_price"],
        high:response["high"],
        low:response["low"],
    };
    return quote;
}

class Stock {

    private inst:any; // axios实例
    private barItemArray:Map<string,vscode.StatusBarItem>=new Map<string,vscode.StatusBarItem>(); // 状态栏项目集合
    private webviewPanel:vscode.WebviewPanel|null=null; // Webview面板
    private pankouPollTime:NodeJS.Timer|null=null; // 盘口轮询定时器

    constructor( ) {
        // 初始化axios实例
        this.inst= axios.create({
            baseURL: 'https://stock.xueqiu.com',
            timeout: 5000,
            headers:{'Connection': 'keep-alive',
                    'Accept-Encoding': 'gzip, deflate, br',
            },
        });
    }

    /**
     * 更新状态栏信息
     * @param item 行情信息
     */
    public updateStatusBarItem(item:QuoteInfo) {
        const message = `「${item.symbol}」${item.current} ${item.percent}%`;
        let barItem= this.barItemArray.get(item.symbol);
        if (barItem === undefined){
            const newBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left);
            newBarItem.text = message;
            this.barItemArray.set(item.symbol,newBarItem);
            newBarItem.show();
        } else {
            barItem.text = message;
            barItem.show();
        }
    }
    /**
     * 更新Webview中的股票盘口信息
     */
    public updateStocksPankouInfo():void{

        const config = vscode.workspace.getConfiguration();
        const stocks = config.get<string[]>('stock.stocks');

        if (!Array.isArray(stocks)) {
            vscode.window.showInformationMessage('config setting stocks error');
            return ;
        }

        let promiseArray:any[]=[]; 
        for ( let s of stocks) {
			const url = `/v5/stock/realtime/quotec.json?symbol=${s}`;
            promiseArray.push(this.inst.get(url));
        }

        Promise.all(promiseArray).then((results)=>{
            if (this.webviewPanel===null)
            {
                this.webviewPanel=vscode.window.createWebviewPanel("shuai","quotec",vscode.ViewColumn.Active);
                this.webviewPanel.onDidDispose((event)=>{
                    this.webviewPanel=null;
                    if (this.pankouPollTime!==null){
                        clearInterval(this.pankouPollTime);
                    }
                });

                const pollTime = config.get<number>('stock.pankouPollTime');
                if (typeof pollTime === 'number'){
                    this.pankouPollTime=setInterval(()=>{
                        this.updateStocksPankouInfo();
                    },pollTime*1000);
                }
            }
            let quoteInfos:QuoteInfo[]=[];
            for (let response of results) {
                if (response.data["error_code"]===0){
                    quoteInfos.push(parseRealTimeInfo(response.data["data"][0]));
                } else{
                }
            }
            this.formatStockInfo(quoteInfos);
        }).catch(function (error){
            vscode.window.showInformationMessage(JSON.stringify(error.response));
        });
    }
    /**
     * 检查是否在交易时间
     * 周一到周五 9:00 - 16:00
     */
    public checkStockTime():boolean{
        const nowDate=new Date();
        if (0<nowDate.getDay()&&nowDate.getDay()<6){
            if( 9<=nowDate.getHours()&&nowDate.getHours()<16) {
                return true;
            }
        }
        return false;
    }

    /**
     * 更新指数信息（状态栏）
     */
    public updateIndexInfo():void{

        if (!this.checkStockTime()){
            this.barItemArray.forEach((val,key,map)=>{
                val.dispose();
                map.delete(key);
            });
            return;
        }

        const config = vscode.workspace.getConfiguration();
        const indexs = config.get<string[]>('stock.indexs');

        if (!Array.isArray(indexs)) {
            vscode.window.showInformationMessage('config setting stocks error');
            return ;
        }

        let promiseArray:any[]=[]; 
        for ( let s of indexs) {
			const url = `/v5/stock/realtime/quotec.json?symbol=${s}`;
            promiseArray.push(this.inst.get(url));
        }

        this.barItemArray.forEach((val,key,map)=>{
            for ( let s of indexs) {
                if (s===key){
                    return;
                }
            }
            val.dispose();
            map.delete(key);
        });

        Promise.all(promiseArray).then((results)=> {
            for (let response of results) {
                if (response.data["error_code"]===0){
                    let respInfo= response.data["data"][0];
                    const item:QuoteInfo= parseRealTimeInfo(respInfo);
                    this.updateStatusBarItem(item);
                }
            }

        }).catch(function (error){
            vscode.window.showInformationMessage(JSON.stringify(error.response));
        });
    }
    /**
     * 格式化股票信息并显示在Webview中
     * @param infos 股票行情数组
     */
    public formatStockInfo(infos:QuoteInfo[]){
        if (this.webviewPanel===null){
            return ;
        }

        let rows = "";
        for (let quote of infos) {
            const upColor = "#e394dc";
            const downColor = "#6A9955";
            let percentColorStyle = "";
            if (quote.percent > 0) {
                percentColorStyle = `color: ${upColor};`;
            } else if (quote.percent < 0) {
                percentColorStyle = `color: ${downColor};`;
            }
            let currentColorStyle = "";
            if (quote.current > quote.avg_price) {
                currentColorStyle = `color: ${upColor};`;
            } else if (quote.current < quote.avg_price) {
                currentColorStyle = `color: ${downColor};`;
            }
            
            const formatNumber = (num: number) => {
                return parseFloat(num.toFixed(3));
            };

            rows += `<tr>
                <td>${quote.symbol}</td>
                <td style="${currentColorStyle}">${formatNumber(quote.current)}</td>
                <td style="${percentColorStyle}">${formatNumber(quote.percent)}%</td>
                <td>${formatNumber(quote.high)}</td>
                <td>${formatNumber(quote.low)}</td>
                <td>${formatNumber(quote.avg_price)}</td>
            </tr>`;
        }

        this.webviewPanel.webview.html = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Stock Quotes</title>
    <style>
        body { 
            font-family: var(--vscode-font-family); 
            color: var(--vscode-editor-foreground); 
            background-color: var(--vscode-editor-background); 
            padding: 0px; 
            font-size: 12px;
        }
        table { border-collapse: collapse; width: auto; }
        th, td { text-align: left; padding: 1px 6px; border-bottom: 1px solid var(--vscode-panel-border); white-space: nowrap; }
    </style>
</head>
<body>
    <table>
        <thead>
            <tr>
                <th>Symbol</th>
                <th>Current</th>
                <th>Percent</th>
                <th>High</th>
                <th>Low</th>
                <th>Avg Price</th>
            </tr>
        </thead>
        <tbody>
            ${rows}
        </tbody>
    </table>
</body>
</html>`;
    }
}

/**
 * 插件激活时调用
 */
export function activate(context: vscode.ExtensionContext) {

    let stock = new Stock();

    const config = vscode.workspace.getConfiguration();
    const pollTime = config.get<number>('stock.indexPollTime');
    if (typeof pollTime === 'number'){
        setInterval(()=>{
            stock.updateIndexInfo();
        },pollTime*1000);
    }

    let barItem=vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right,-100);
    barItem.text="XQ";
    barItem.command="extension.createWebview";
    barItem.show();

    let disposable = vscode.commands.registerCommand('extension.createWebview', () => {
        stock.updateStocksPankouInfo();
    });

    context.subscriptions.push(disposable);
    context.subscriptions.push(barItem);
}

// this method is called when your extension is deactivated
export function deactivate() {
}