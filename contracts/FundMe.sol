//SPDX-License-Identifier:MIT
pragma solidity ^0.8.20;

import {AggregatorV3Interface} from "./AggregatorV3Interface.sol";

//1.创建一个收款函数
//2.记录投资人并且查看
//3.在锁定期后，达到目标值，生产商可以提款
//4.在锁定期后，未达到目标值，投资人可以退款

contract FundMe{

    //设置价格喂价器，用于获取ETH/USD价格
    AggregatorV3Interface public dataFeed;

    //投资人地址 => 投资金额
    mapping(address => uint256) public fundersToAmount;

    //设置最小额度
    //constant 常量关键字
    uint256 constant MINIMUM_VALUE = 100 * 10 ** 18;

    //设置目标值
    uint256 constant TARGET = 1000 * 10 ** 18;

    //设置合约的所有者
    address public owner;

    //设置时间戳
    uint256 deploymentTimestamp;//合约部署时间
    uint256 lockTime;//锁定期

    //被信任的ERC20合约的地址
    address erc20Addr;

    //合约状态，是否执行了getFund
    bool public getFundSuccess = false;

    // 添加一个新状态：是否已领取代币
    mapping(address => bool) public hasClaimedTokens;

    event FundWithdrawByOwner(uint256);

    event RefundByFunder(address, uint256);

    //将存储投资者的数组替换为事件。
    // 在链上存储一个动态数组（尤其是地址）是非常昂贵的，特别是第一次添加元素时。
    // 通过发出一个事件，我们可以将记录投资者的任务转移到链下，链下应用（如前端页面）可以监听这些事件来构建完整的投资者列表。
    // 这大大降低了新投资者首次参与的 Gas 费用。
    event FunderAdded(address indexed funder, uint256 amount);
    
    //构造函数,只有在合约部署的时候执行一次
    constructor(uint256 _lockTime, address dataFeedAddr){
        //sepolia testnet
        dataFeed = AggregatorV3Interface(dataFeedAddr);
        //给owner赋值
        owner = msg.sender;
        deploymentTimestamp = block.timestamp;
        lockTime = _lockTime;
    }

    //关键字payable，表明这个函数可以用于接受链上的原生token，用于收款
    function fund() external payable{
        //require用于条件检查的关键字
        //主要作用是验证输入条件或状态是否满足，如果不满足则会回滚当前交易并抛出错误
        //同时消耗的 gas 会被返还（仅扣除执行到 require 前的 gas）
        //require(条件表达式, "错误提示信息");
        require(convertETHToUSD(msg.value)>=MINIMUM_VALUE,"Send more ETH");
        require(block.timestamp < deploymentTimestamp + lockTime,"window is closed");

        uint256 existingAmount = fundersToAmount[msg.sender];
        bool isNewFunder = existingAmount == 0;
        
        // 当一个新投资者加入时，发出 FunderAdded 事件，而不是将其推入数组。
        // emit 操作比 storage 的写操作（SSTORE）便宜得多。
        if (isNewFunder) {
            emit FunderAdded(msg.sender, msg.value);
        }
        
        // 单次存储写入 (这部分逻辑保持不变，因为它对合约至关重要)
        fundersToAmount[msg.sender] = existingAmount + msg.value;
    }

    function getChainlinkDataFeedLatestAnswer() public view returns (int) {
        // prettier-ignore
        (
            /* uint80 roundId */,
            int256 answer,
            /*uint256 startedAt*/,
            /*uint256 updatedAt*/,
            /*uint80 answeredInRound*/
        ) = dataFeed.latestRoundData();
        return answer;
    }

    function convertETHToUSD(uint256 ethAmount) internal view returns(uint256){
        //getChainlinkDataFeedLatestAnswer返回值为int，需要强制类型转换为uint
        uint256 ethPrice = uint256(getChainlinkDataFeedLatestAnswer());
        //ethAmount以wei为基本单位，一个ETH等于10**18wei，但是ethPrice通过预言机获取都会有一个精度，精度不一定能和前面的wei对上
        //比如ETH / USD 比如 ETH/USD 价格可能返回的是 "185000000000"，实际代表 1850.00 美元，精度是 10^8（也就是小数点后 8 位）
        //但比如是别的 设为X，X/ETH 价格可能返回 "2500000000000000"，实际代表 0.0025 X，精度是 10^18
        //为什么需要这样？因为区块链上只能处理整数，不能直接用小数。所以大家约定好一个精度，把真实价格放大相应倍数后存为整数。
        //在你的代码中，需要注意 ETH 数量（wei 单位，10^18 精度）和价格（可能是 10^8 或其他精度）的匹配，必要时需要做精度转换，就像把 "分" 转换成 "元" 一样。
        return (ethAmount * ethPrice)/(10 ** 8);
    }

    //转让合约所有者
    function transferOwnership(address newOwner) public onlyOwner{
        //限定条件，只有合约所有者可以调用
        owner = newOwner;
    }

    //提款
    function getFund() external windowClosed onlyOwner{
        //balance 获取合约的余额
        require(convertETHToUSD(address(this).balance) >= TARGET,"Target is not reached");
        //三种转账方式

        //transfer（纯转账）：transfer ETH revert if tx failed
        //payable(msg.sender).transfer(address(this).balance);

        //send（纯转账）
        // bool success = payable(msg.sender).send(address(this).balance);
        // // require(success,"tx failed");

        //call：transfer ETH with data   return value of function and bool
        //（转账过程中还需要调用函数或者需要带有数据，也可以处理纯转账）理论上所有情况都可以使用call，官方也推荐
        uint256 balance = address(this).balance;
        (bool success, ) = payable(msg.sender).call{value: balance}("");
        require(success, "Transfer tx failed");
        
        getFundSuccess = true;
        emit FundWithdrawByOwner(balance);
    }

    function refund() external windowClosed{
        require(convertETHToUSD(address(this).balance) < TARGET,"Target is reached");
        require(fundersToAmount[msg.sender] != 0,"There is no found for you");
        
        // 遵循 "检查-生效-交互" 模式，先更新状态再转账，防止重入攻击
        uint256 amountToRefund = fundersToAmount[msg.sender];
        fundersToAmount[msg.sender] = 0;
        bool success;
        
        (success, ) = payable(msg.sender).call{value: amountToRefund}("");
        require(success,"Transfer tx failed");
        // 如果转账失败，需要将金额返还给用户，但 call 的失败会 revert 整个交易，所以状态不会被错误更新。
        fundersToAmount[msg.sender] = 0;
        emit RefundByFunder(msg.sender, amountToRefund);
    }

    function setFunderToAmount(address funder, uint256 amountToUpdate) external {
        //msg.sender 的核心规则就是：谁调用函数，它就是谁的地址----可能是用户的钱包地址，也可能是其他合约的地址
        //这里的msg.sender的地址是FundTokenERC20的地址，然后FundTokenERC20又被信任了，在下面的setERC20Addr里
        //所以msg.sender == erc20Addr
        //只有被信任的合约才能调用此方法
        require(msg.sender == erc20Addr, "You do not have permission to call this function");
        fundersToAmount[funder] = amountToUpdate;
    }

    //设置被信任的合约
    function setERC20Addr(address _erc20Addr) public onlyOwner {
        erc20Addr = _erc20Addr;
    }

    // 添加代币领取记录
    function markAsClaimed(address investor) external {
        require(msg.sender == erc20Addr, "Only token contract can call this");
        hasClaimedTokens[investor] = true;
    }

    modifier windowClosed() {
        require(block.timestamp >= deploymentTimestamp + lockTime,"window is not closed");
        //下划线的意思是：如果下划线是在require下面的，就说明会先执行require的判断，然后再执行函数里的其他操作，在上面的话反之
        _;
    }

    modifier onlyOwner() {
        require(msg.sender == owner,"this function can only be called by owner");
        _;
    }

}